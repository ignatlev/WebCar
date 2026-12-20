import { describe, expect, it } from "vitest";
import { conflictingRanges, dayInfo, isPeriodFree, monthGrid, type BookedRange } from "@/lib/availability";

const local = (y: number, m: number, d: number, h = 0) => new Date(y, m - 1, d, h, 0, 0, 0);
const range = (start: Date, end: Date): BookedRange => ({ start: start.toISOString(), end: end.toISOString(), status: "booked" });
const NOW = local(2030, 1, 1, 9);

describe("dayInfo", () => {
  const booked = [range(local(2030, 3, 10, 10), local(2030, 3, 13, 10))];

  it("marks days fully inside a booking as booked", () => {
    expect(dayInfo(local(2030, 3, 11), booked, { now: NOW }).status).toBe("booked");
    expect(dayInfo(local(2030, 3, 12), booked, { now: NOW }).status).toBe("booked");
  });

  it("marks pickup and return days as partly booked with the booked times", () => {
    const pickup = dayInfo(local(2030, 3, 10), booked, { now: NOW });
    expect(pickup.status).toBe("partial");
    expect(pickup.slices[0].from.getHours()).toBe(10);
    expect(dayInfo(local(2030, 3, 13), booked, { now: NOW }).status).toBe("partial");
  });

  it("marks free, past and non-bookable days", () => {
    expect(dayInfo(local(2030, 3, 14), booked, { now: NOW }).status).toBe("available");
    expect(dayInfo(local(2029, 12, 31), booked, { now: NOW }).status).toBe("past");
    expect(dayInfo(local(2030, 3, 14), booked, { now: NOW, bookable: false }).status).toBe("unavailable");
  });

  it("treats two back-to-back bookings covering a day as fully booked", () => {
    const pair = [range(local(2030, 4, 1, 0), local(2030, 4, 1, 12)), range(local(2030, 4, 1, 12), local(2030, 4, 2, 0))];
    expect(dayInfo(local(2030, 4, 1), pair, { now: NOW }).status).toBe("booked");
  });
});

describe("conflictingRanges / isPeriodFree", () => {
  const booked = [range(local(2030, 3, 10, 10), local(2030, 3, 13, 10))];

  it("finds clashes using the same overlap rule as the server", () => {
    expect(conflictingRanges(booked, local(2030, 3, 12, 10), local(2030, 3, 15, 10))).toHaveLength(1);
    expect(isPeriodFree(booked, local(2030, 3, 8, 10), local(2030, 3, 11, 10))).toBe(false);
  });

  it("allows a booking that starts exactly when the previous one ends", () => {
    expect(isPeriodFree(booked, local(2030, 3, 13, 10), local(2030, 3, 14, 10))).toBe(true);
    expect(isPeriodFree(booked, local(2030, 3, 9, 10), local(2030, 3, 10, 10))).toBe(true);
  });
});

describe("monthGrid", () => {
  it("starts weeks on Monday and pads to whole weeks", () => {
    const grid = monthGrid(local(2030, 3, 1));
    expect(grid[0].getDay()).toBe(1);
    expect(grid.length % 7).toBe(0);
    expect(grid.some((d) => d.getMonth() === 2 && d.getDate() === 31)).toBe(true);
  });
});
