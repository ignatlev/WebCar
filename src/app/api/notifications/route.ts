import { formatDateTime } from "@/lib/format";
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { apiUser, handle } from "@/lib/api";
import { isStaff } from "@/lib/auth/permissions";

export const GET = handle(async () => {
  const user = await apiUser();
  const now = new Date();
  const in24h = new Date(now.getTime() + 24 * 60 * 60 * 1000);

  if (!isStaff(user.role)) {
    const upcoming = await db.reservation.findMany({
      where: { customerId: user.customerId ?? "-", status: { in: ["PENDING", "CONFIRMED", "ACTIVE"] } },
      include: { vehicle: { select: { brand: true, model: true } } },
      orderBy: { pickupAt: "asc" },
      take: 8,
    });
    return NextResponse.json({
      items: upcoming.map((r) => ({
        id: r.id,
        message:
          r.status === "ACTIVE"
            ? `${r.vehicle.brand} ${r.vehicle.model} is due back ${formatDateTime(r.returnAt)}`
            : `${r.vehicle.brand} ${r.vehicle.model} booking ${r.code} is ${r.status.toLowerCase()}`,
        createdAt: r.updatedAt.toISOString(),
        href: `/portal/reservations/${r.id}`,
      })),
    });
  }

  const [due, activity] = await Promise.all([
    db.reservation.findMany({
      where: {
        OR: [
          { status: { in: ["PENDING", "CONFIRMED"] }, pickupAt: { gte: now, lte: in24h } },
          { status: "ACTIVE", returnAt: { lte: in24h } },
        ],
      },
      include: { vehicle: { select: { brand: true, model: true } }, customer: { select: { firstName: true, lastName: true } } },
      orderBy: { pickupAt: "asc" },
      take: 6,
    }),
    db.activityLog.findMany({ orderBy: { createdAt: "desc" }, take: 8 }),
  ]);

  const items = [
    ...due.map((r) => ({
      id: `due-${r.id}`,
      message:
        r.status === "ACTIVE"
          ? `${r.returnAt < now ? "Overdue" : "Return due"}: ${r.vehicle.brand} ${r.vehicle.model} (${r.customer.firstName} ${r.customer.lastName})`
          : `Pickup soon: ${r.vehicle.brand} ${r.vehicle.model} for ${r.customer.firstName} ${r.customer.lastName}`,
      createdAt: (r.status === "ACTIVE" ? r.returnAt : r.pickupAt).toISOString(),
      href: `/reservations/${r.id}`,
    })),
    ...activity.map((a) => ({
      id: a.id,
      message: a.message,
      createdAt: a.createdAt.toISOString(),
      href: a.entityType === "Reservation" && a.entityId ? `/reservations/${a.entityId}` : a.entityType === "Vehicle" && a.entityId ? `/vehicles/${a.entityId}` : null,
    })),
  ];
  return NextResponse.json({ items });
});
