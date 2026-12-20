import "server-only";
import { db } from "@/lib/db";
import type { BookedRange } from "@/lib/availability";
import { BLOCKING_STATUSES } from "@/lib/services/reservations";

export const MAX_AVAILABILITY_DAYS = 366;

export async function getVehicleAvailability(vehicleId: string, from: Date, to: Date) {
  const vehicle = await db.vehicle.findUnique({ where: { id: vehicleId }, select: { id: true, status: true } });
  if (!vehicle) return null;
  const rows = await db.reservation.findMany({
    where: { vehicleId, status: { in: BLOCKING_STATUSES }, pickupAt: { lt: to }, returnAt: { gt: from } },
    select: { pickupAt: true, returnAt: true, status: true },
    orderBy: { pickupAt: "asc" },
  });
  const booked: BookedRange[] = rows.map((r) => ({
    start: r.pickupAt.toISOString(),
    end: r.returnAt.toISOString(),
    status: r.status === "PENDING" ? "pending" : r.status === "ACTIVE" ? "rented" : "booked",
  }));
  return {
    vehicleId,
    bookable: vehicle.status !== "MAINTENANCE" && vehicle.status !== "UNAVAILABLE",
    from: from.toISOString(),
    to: to.toISOString(),
    booked,
  };
}

export type VehicleAvailability = NonNullable<Awaited<ReturnType<typeof getVehicleAvailability>>>;
