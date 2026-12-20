import { periodsOverlap } from "@/lib/pricing";

export type BookedRange = { start: string; end: string; status: "pending" | "booked" | "rented" };

export type DayStatus = "past" | "available" | "partial" | "booked" | "unavailable";

export type DayInfo = {
  status: DayStatus;
  slices: { from: Date; to: Date }[];
};

export const DAY_MS = 24 * 60 * 60 * 1000;

export function startOfDay(d: Date): Date {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

export function addDays(d: Date, n: number): Date {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
}

export function dayInfo(day: Date, booked: BookedRange[], opts: { now?: Date; bookable?: boolean } = {}): DayInfo {
  const from = startOfDay(day);
  const to = addDays(from, 1);
  const now = opts.now ?? new Date();
  const slices: { from: Date; to: Date }[] = [];
  for (const b of booked) {
    const s = new Date(b.start);
    const e = new Date(b.end);
    if (periodsOverlap(s, e, from, to)) slices.push({ from: s < from ? from : s, to: e > to ? to : e });
  }
  slices.sort((a, b) => a.from.getTime() - b.from.getTime());

  if (to.getTime() <= now.getTime()) return { status: "past", slices };
  if (opts.bookable === false) return { status: "unavailable", slices };
  if (slices.length === 0) return { status: "available", slices };

  let coveredUntil = from.getTime();
  for (const s of slices) {
    if (s.from.getTime() > coveredUntil) break;
    coveredUntil = Math.max(coveredUntil, s.to.getTime());
  }
  return { status: coveredUntil >= to.getTime() ? "booked" : "partial", slices };
}

export function conflictingRanges(booked: BookedRange[], pickupAt: Date, returnAt: Date): BookedRange[] {
  return booked.filter((b) => periodsOverlap(new Date(b.start), new Date(b.end), pickupAt, returnAt));
}

export function isPeriodFree(booked: BookedRange[], pickupAt: Date, returnAt: Date): boolean {
  return conflictingRanges(booked, pickupAt, returnAt).length === 0;
}

export function monthGrid(month: Date): Date[] {
  const first = new Date(month.getFullYear(), month.getMonth(), 1);
  const offset = (first.getDay() + 6) % 7;
  const start = addDays(first, -offset);
  const last = new Date(month.getFullYear(), month.getMonth() + 1, 0);
  const days = Math.ceil((offset + last.getDate()) / 7) * 7;
  return Array.from({ length: days }, (_, i) => addDays(start, i));
}

