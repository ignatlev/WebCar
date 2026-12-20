import { describe, expect, it } from "vitest";
import {
  calculateQuote,
  canHandOver,
  discountFor,
  lateReturnDays,
  periodsOverlap,
  rentalDays,
  validateDeal,
  validateRentalPeriod,
  type DealLike,
} from "@/lib/pricing";

const d = (s: string) => new Date(s);
const HOUR = 3600_000;
const DAY = 24 * HOUR;

describe("rentalDays", () => {
  it("counts every started 24h period", () => {
    expect(rentalDays(d("2027-01-01T10:00"), d("2027-01-02T10:00"))).toBe(1);
    expect(rentalDays(d("2027-01-01T10:00"), d("2027-01-02T10:01"))).toBe(2);
    expect(rentalDays(d("2027-01-01T10:00"), d("2027-01-08T10:00"))).toBe(7);
  });
  it("charges at least one day for short rentals", () => {
    expect(rentalDays(d("2027-01-01T10:00"), d("2027-01-01T12:00"))).toBe(1);
  });
  it("returns 0 for an invalid period", () => {
    expect(rentalDays(d("2027-01-02T10:00"), d("2027-01-01T10:00"))).toBe(0);
  });
});

describe("validateRentalPeriod", () => {
  const now = d("2027-01-01T09:00");
  it("accepts a normal future booking", () => {
    expect(validateRentalPeriod(d("2027-01-02T10:00"), d("2027-01-05T10:00"), now)).toBeNull();
  });
  it("rejects a pickup in the past", () => {
    expect(validateRentalPeriod(d("2026-12-31T10:00"), d("2027-01-05T10:00"), now)).toMatch(/past/);
  });
  it("rejects return before pickup", () => {
    expect(validateRentalPeriod(d("2027-01-05T10:00"), d("2027-01-02T10:00"), now)).toMatch(/after pickup/);
  });
  it("rejects rentals shorter than one hour", () => {
    expect(validateRentalPeriod(d("2027-01-02T10:00"), d("2027-01-02T10:30"), now)).toMatch(/one hour/);
  });
  it("rejects rentals longer than 90 days", () => {
    expect(validateRentalPeriod(d("2027-01-02T10:00"), d("2027-06-02T10:00"), now)).toMatch(/90 days/);
  });
});

describe("calculateQuote", () => {
  const base = { dailyRate: 5000, pickupAt: d("2027-01-01T10:00"), returnAt: d("2027-01-04T10:00") };
  it("multiplies the daily rate by rental days", () => {
    expect(calculateQuote(base)).toEqual({ days: 3, dailyRate: 5000, baseAmount: 15000, extrasAmount: 0, discountAmount: 0, totalAmount: 15000 });
  });
  it("adds per-day extras once each", () => {
    const q = calculateQuote({ ...base, extras: ["GPS", "GPS", "CHILD_SEAT"] });
    expect(q.extrasAmount).toBe((500 + 700) * 3);
    expect(q.totalAmount).toBe(15000 + 3600);
  });
  it("applies a percentage discount to base + extras", () => {
    const q = calculateQuote({ ...base, extras: ["GPS"], deal: { discountType: "PERCENTAGE", value: 10 } });
    expect(q.discountAmount).toBe(Math.round((15000 + 1500) * 0.1));
    expect(q.totalAmount).toBe(16500 - 1650);
  });
  it("never discounts below zero", () => {
    const q = calculateQuote({ ...base, deal: { discountType: "FIXED", value: 999999 } });
    expect(q.totalAmount).toBe(0);
    expect(discountFor({ discountType: "FIXED", value: 2000 }, 1500)).toBe(1500);
  });
});

describe("validateDeal", () => {
  const deal: DealLike = {
    code: "TEST10", discountType: "PERCENTAGE", value: 10, minDays: 3, isActive: true,
    startsAt: d("2027-01-01T00:00"), endsAt: d("2027-02-01T00:00"), usageLimit: 5, usageCount: 0,
  };
  const at = d("2027-01-15T12:00");
  it("accepts a valid code", () => expect(validateDeal(deal, 3, at)).toBeNull());
  it("rejects inactive codes", () => expect(validateDeal({ ...deal, isActive: false }, 3, at)).toMatch(/not active/));
  it("rejects expired codes", () => expect(validateDeal(deal, 3, d("2027-03-01"))).toMatch(/expired/));
  it("rejects codes not yet valid", () => expect(validateDeal(deal, 3, d("2026-12-01"))).toMatch(/not valid yet/));
  it("enforces the usage limit", () => expect(validateDeal({ ...deal, usageCount: 5 }, 3, at)).toMatch(/usage limit/));
  it("enforces the minimum rental length", () => expect(validateDeal(deal, 2, at)).toMatch(/at least 3 days/));
});

describe("lateReturnDays", () => {
  const due = d("2027-01-05T10:00");
  it("allows a one hour grace period", () => expect(lateReturnDays(due, new Date(due.getTime() + 59 * 60_000))).toBe(0));
  it("charges a day once the grace period is exceeded", () => expect(lateReturnDays(due, new Date(due.getTime() + 2 * HOUR))).toBe(1));
  it("charges each started extra day", () => expect(lateReturnDays(due, new Date(due.getTime() + DAY + 2 * HOUR))).toBe(2));
});

describe("periodsOverlap", () => {
  const a = [d("2027-01-01T10:00"), d("2027-01-05T10:00")] as const;
  it("detects overlapping periods", () => expect(periodsOverlap(a[0], a[1], d("2027-01-04T10:00"), d("2027-01-08T10:00"))).toBe(true));
  it("detects a period inside another", () => expect(periodsOverlap(a[0], a[1], d("2027-01-02T10:00"), d("2027-01-03T10:00"))).toBe(true));
  it("allows back-to-back bookings", () => expect(periodsOverlap(a[0], a[1], a[1], d("2027-01-08T10:00"))).toBe(false));
});

describe("canHandOver", () => {
  const now = d("2027-01-01T10:00");
  it("allows handover within 24h of pickup", () => expect(canHandOver(d("2027-01-02T09:00"), now)).toBe(true));
  it("blocks handover earlier than 24h before pickup", () => expect(canHandOver(d("2027-01-03T10:00"), now)).toBe(false));
});
