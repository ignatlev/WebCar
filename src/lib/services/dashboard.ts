import "server-only";
import { db } from "@/lib/db";
import { DAY_MS } from "@/lib/pricing";

async function netRevenue(from?: Date, to?: Date) {
  const where = { status: { in: ["COMPLETED", "REFUNDED"] as ("COMPLETED" | "REFUNDED")[] }, processedAt: { gte: from, lt: to } };
  const [payments, refunds] = await Promise.all([
    db.transaction.aggregate({ where: { ...where, type: "PAYMENT" }, _sum: { amount: true } }),
    db.transaction.aggregate({ where: { ...where, type: "REFUND", status: "COMPLETED" }, _sum: { amount: true } }),
  ]);
  return (payments._sum.amount ?? 0) - (refunds._sum.amount ?? 0);
}

export async function getDashboardStats() {
  const now = new Date();
  const weekAgo = new Date(now.getTime() - 7 * DAY_MS);

  const [statusGroups, totalReservations, weekReservations, revenue, weekRevenue, outstanding] = await Promise.all([
    db.vehicle.groupBy({ by: ["status"], _count: { _all: true } }),
    db.reservation.count({ where: { status: { not: "CANCELLED" } } }),
    db.reservation.count({ where: { createdAt: { gte: weekAgo }, status: { not: "CANCELLED" } } }),
    netRevenue(),
    netRevenue(weekAgo, now),
    pendingPayments(),
  ]);

  const byStatus = Object.fromEntries(statusGroups.map((g) => [g.status, g._count._all])) as Record<string, number>;
  const totalVehicles = statusGroups.reduce((s, g) => s + g._count._all, 0);
  return {
    totalVehicles,
    available: byStatus.AVAILABLE ?? 0,
    rented: byStatus.RENTED ?? 0,
    byStatus,
    totalReservations,
    weekReservations,
    revenue,
    weekRevenue,
    pendingPayments: outstanding,
  };
}

export async function pendingPayments() {
  const open = await db.reservation.findMany({
    where: { status: { in: ["PENDING", "CONFIRMED", "ACTIVE", "COMPLETED"] } },
    select: { totalAmount: true, transactions: { where: { status: { in: ["COMPLETED", "REFUNDED"] } }, select: { type: true, amount: true } } },
  });
  let amount = 0;
  let count = 0;
  for (const r of open) {
    const paid = r.transactions.reduce((s, t) => s + (t.type === "PAYMENT" ? t.amount : -t.amount), 0);
    if (r.totalAmount - paid > 0) {
      amount += r.totalAmount - paid;
      count++;
    }
  }
  return { amount, count };
}

export async function revenueSeries(days: number) {
  const end = new Date();
  end.setHours(23, 59, 59, 999);
  const start = new Date(end.getTime() - days * DAY_MS + 1);
  const rows = await db.transaction.findMany({
    where: { status: { in: ["COMPLETED", "REFUNDED"] }, processedAt: { gte: start, lte: end } },
    select: { type: true, status: true, amount: true, processedAt: true },
  });
  const buckets = new Map<string, number>();
  for (let i = 0; i < days; i++) {
    const d = new Date(start.getTime() + i * DAY_MS);
    buckets.set(d.toISOString().slice(0, 10), 0);
  }
  for (const t of rows) {
    if (t.type === "REFUND" && t.status !== "COMPLETED") continue;
    const key = new Date(t.processedAt!).toISOString().slice(0, 10);
    if (!buckets.has(key)) continue;
    buckets.set(key, buckets.get(key)! + (t.type === "PAYMENT" ? t.amount : -t.amount));
  }
  return Array.from(buckets, ([date, amount]) => ({ date, amount }));
}

export async function popularVehicles(limit = 5) {
  const groups = await db.reservation.groupBy({
    by: ["vehicleId"],
    where: { status: { not: "CANCELLED" } },
    _count: { _all: true },
    _sum: { totalAmount: true },
    orderBy: { _count: { vehicleId: "desc" } },
    take: limit,
  });
  const vehicles = await db.vehicle.findMany({ where: { id: { in: groups.map((g) => g.vehicleId) } }, select: { id: true, brand: true, model: true, imageUrl: true } });
  return groups.map((g) => ({
    vehicle: vehicles.find((v) => v.id === g.vehicleId)!,
    rentals: g._count._all,
    revenue: g._sum.totalAmount ?? 0,
  }));
}
