export const DAY_MS = 24 * 60 * 60 * 1000;
export const LATE_GRACE_MS = 60 * 60 * 1000;
export const MAX_RENTAL_DAYS = 90;

export const EXTRAS = {
  GPS: { label: "GPS navigation", perDay: 500 },
  CHILD_SEAT: { label: "Child seat", perDay: 700 },
  ADDITIONAL_DRIVER: { label: "Additional driver", perDay: 1000 },
  FULL_INSURANCE: { label: "Full insurance cover", perDay: 1500 },
} as const;

export type ExtraCode = keyof typeof EXTRAS;
export const EXTRA_CODES = Object.keys(EXTRAS) as ExtraCode[];

export type DealLike = {
  code: string;
  discountType: "PERCENTAGE" | "FIXED";
  value: number;
  minDays: number;
  startsAt: Date;
  endsAt: Date;
  usageLimit: number | null;
  usageCount: number;
  isActive: boolean;
};

export type Quote = {
  days: number;
  dailyRate: number;
  baseAmount: number;
  extrasAmount: number;
  discountAmount: number;
  totalAmount: number;
};

export function rentalDays(pickupAt: Date, returnAt: Date): number {
  const ms = returnAt.getTime() - pickupAt.getTime();
  if (ms <= 0) return 0;
  return Math.max(1, Math.ceil(ms / DAY_MS));
}

export function validateRentalPeriod(pickupAt: Date, returnAt: Date, now: Date = new Date()): string | null {
  if (Number.isNaN(pickupAt.getTime()) || Number.isNaN(returnAt.getTime())) return "Invalid date.";
  if (pickupAt.getTime() < now.getTime() - 15 * 60 * 1000) return "Pickup time cannot be in the past.";
  if (returnAt.getTime() <= pickupAt.getTime()) return "Return time must be after pickup time.";
  if (returnAt.getTime() - pickupAt.getTime() < 60 * 60 * 1000) return "Minimum rental period is one hour.";
  if (rentalDays(pickupAt, returnAt) > MAX_RENTAL_DAYS) return `Maximum rental period is ${MAX_RENTAL_DAYS} days.`;
  return null;
}

export function validateDeal(deal: DealLike, days: number, at: Date = new Date()): string | null {
  if (!deal.isActive) return "This promo code is not active.";
  if (at < deal.startsAt) return "This promo code is not valid yet.";
  if (at > deal.endsAt) return "This promo code has expired.";
  if (deal.usageLimit !== null && deal.usageCount >= deal.usageLimit) return "This promo code has reached its usage limit.";
  if (days < deal.minDays) return `This promo code requires a rental of at least ${deal.minDays} days.`;
  return null;
}

export function discountFor(deal: Pick<DealLike, "discountType" | "value">, subtotal: number): number {
  const raw = deal.discountType === "PERCENTAGE" ? Math.round((subtotal * deal.value) / 100) : deal.value;
  return Math.max(0, Math.min(raw, subtotal));
}

export function calculateQuote(input: {
  dailyRate: number;
  pickupAt: Date;
  returnAt: Date;
  extras?: readonly ExtraCode[];
  deal?: Pick<DealLike, "discountType" | "value"> | null;
}): Quote {
  const days = rentalDays(input.pickupAt, input.returnAt);
  const baseAmount = days * input.dailyRate;
  const unique = Array.from(new Set(input.extras ?? []));
  const extrasAmount = unique.reduce((sum, code) => sum + EXTRAS[code].perDay * days, 0);
  const subtotal = baseAmount + extrasAmount;
  const discountAmount = input.deal ? discountFor(input.deal, subtotal) : 0;
  return {
    days,
    dailyRate: input.dailyRate,
    baseAmount,
    extrasAmount,
    discountAmount,
    totalAmount: subtotal - discountAmount,
  };
}

export function lateReturnDays(returnAt: Date, actualReturnAt: Date): number {
  const late = actualReturnAt.getTime() - returnAt.getTime() - LATE_GRACE_MS;
  if (late <= 0) return 0;
  return Math.ceil(late / DAY_MS);
}

export const EARLY_HANDOVER_MS = 24 * 60 * 60 * 1000;

export function canHandOver(pickupAt: Date, now: Date = new Date()): boolean {
  return pickupAt.getTime() - now.getTime() <= EARLY_HANDOVER_MS;
}

export function periodsOverlap(aStart: Date, aEnd: Date, bStart: Date, bEnd: Date): boolean {
  return aStart.getTime() < bEnd.getTime() && bStart.getTime() < aEnd.getTime();
}
