import { formatNamed } from "@/lib/format";
import "server-only";
import { db } from "@/lib/db";
import { DAY_MS } from "@/lib/pricing";

export type Period = "daily" | "weekly" | "monthly" | "annual";

const mondayOf = (d: Date) => {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  x.setDate(x.getDate() - ((x.getDay() + 6) % 7));
  return x;
};

export async function revenueByPeriod(period: Period) {
  const now = new Date();
  let start: Date;
  let buckets: { key: string; label: string }[] = [];
  const keyOf = (d: Date) => {
    if (period === "daily") return d.toLocaleDateString("en-CA");
    if (period === "weekly") return mondayOf(d).toLocaleDateString("en-CA");
    if (period === "monthly") return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    return String(d.getFullYear());
  };

  if (period === "daily") {
    start = new Date(now.getTime() - 29 * DAY_MS);
    start.setHours(0, 0, 0, 0);
    for (let i = 0; i < 30; i++) {
      const d = new Date(start.getTime() + i * DAY_MS);
      buckets.push({ key: keyOf(d), label: formatNamed(d, { day: "numeric", month: "short" }) });
    }
  } else if (period === "weekly") {
    start = new Date(mondayOf(now).getTime() - 11 * 7 * DAY_MS);
    for (let i = 0; i < 12; i++) {
      const d = new Date(start.getTime() + i * 7 * DAY_MS);
      buckets.push({ key: keyOf(d), label: `w/c ${formatNamed(d, { day: "numeric", month: "short" })}` });
    }
  } else if (period === "monthly") {
    start = new Date(now.getFullYear(), now.getMonth() - 11, 1);
    for (let i = 0; i < 12; i++) {
      const d = new Date(start.getFullYear(), start.getMonth() + i, 1);
      buckets.push({ key: keyOf(d), label: formatNamed(d, { month: "short", year: "2-digit" }) });
    }
  } else {
    const first = await db.transaction.findFirst({ orderBy: { processedAt: "asc" }, select: { processedAt: true } });
    const firstYear = first?.processedAt?.getFullYear() ?? now.getFullYear();
    start = new Date(firstYear, 0, 1);
    buckets = Array.from({ length: now.getFullYear() - firstYear + 1 }, (_, i) => ({ key: String(firstYear + i), label: String(firstYear + i) }));
  }

  const rows = await db.transaction.findMany({
    where: { processedAt: { gte: start }, OR: [{ type: "PAYMENT", status: { in: ["COMPLETED", "REFUNDED"] } }, { type: "REFUND", status: "COMPLETED" }] },
    select: { type: true, amount: true, processedAt: true },
  });
  const sums = new Map(buckets.map((b) => [b.key, 0]));
  for (const t of rows) {
    const k = keyOf(t.processedAt!);
    if (sums.has(k)) sums.set(k, sums.get(k)! + (t.type === "PAYMENT" ? t.amount : -t.amount));
  }
  return buckets.map((b) => ({ label: b.label, value: sums.get(b.key) ?? 0 }));
}

export async function fleetPerformance() {
  const [vehicles, groups] = await Promise.all([
    db.vehicle.findMany({ select: { id: true, brand: true, model: true } }),
    db.reservation.groupBy({ by: ["vehicleId"], where: { status: { in: ["COMPLETED", "ACTIVE", "CONFIRMED"] } }, _count: { _all: true }, _sum: { totalAmount: true, days: true } }),
  ]);
  return vehicles
    .map((v) => {
      const g = groups.find((x) => x.vehicleId === v.id);
      return { id: v.id, name: `${v.brand} ${v.model}`, rentals: g?._count._all ?? 0, revenue: g?._sum.totalAmount ?? 0, days: g?._sum.days ?? 0 };
    })
    .sort((a, b) => b.revenue - a.revenue);
}

export async function occupancyRate(days = 30) {
  const end = new Date();
  const start = new Date(end.getTime() - days * DAY_MS);
  const [fleet, rentals] = await Promise.all([
    db.vehicle.count({ where: { status: { not: "UNAVAILABLE" } } }),
    db.reservation.findMany({
      where: { status: { in: ["ACTIVE", "COMPLETED"] }, pickupAt: { lt: end }, returnAt: { gt: start } },
      select: { pickupAt: true, returnAt: true, actualReturnAt: true },
    }),
  ]);
  const rentedMs = rentals.reduce((sum, r) => {
    const s = Math.max(r.pickupAt.getTime(), start.getTime());
    const e = Math.min((r.actualReturnAt ?? r.returnAt).getTime(), end.getTime());
    return sum + Math.max(0, e - s);
  }, 0);
  const capacity = fleet * days * DAY_MS;
  return capacity ? rentedMs / capacity : 0;
}

export async function reservationStats() {
  const [byStatus, avg, total] = await Promise.all([
    db.reservation.groupBy({ by: ["status"], _count: { _all: true } }),
    db.reservation.aggregate({ where: { status: { in: ["COMPLETED", "ACTIVE"] } }, _avg: { days: true, totalAmount: true } }),
    db.reservation.count(),
  ]);
  const count = (s: string) => byStatus.find((b) => b.status === s)?._count._all ?? 0;
  const cancelled = count("CANCELLED");
  const converted = count("CONFIRMED") + count("ACTIVE") + count("COMPLETED");
  return {
    byStatus: ["PENDING", "CONFIRMED", "ACTIVE", "COMPLETED", "CANCELLED"].map((s) => ({ status: s, count: count(s) })),
    total,
    avgDays: avg._avg.days ?? 0,
    avgValue: avg._avg.totalAmount ?? 0,
    conversionRate: total ? converted / total : 0,
    cancellationRate: total ? cancelled / total : 0,
  };
}

export async function customerAcquisition() {
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth() - 11, 1);
  const rows = await db.customer.findMany({ where: { createdAt: { gte: start } }, select: { createdAt: true } });
  return Array.from({ length: 12 }, (_, i) => {
    const d = new Date(start.getFullYear(), start.getMonth() + i, 1);
    const next = new Date(d.getFullYear(), d.getMonth() + 1, 1);
    return {
      label: formatNamed(d, { month: "short", year: "2-digit" }),
      value: rows.filter((r) => r.createdAt >= d && r.createdAt < next).length,
    };
  });
}
