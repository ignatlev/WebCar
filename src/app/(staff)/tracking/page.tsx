import type { Metadata } from "next";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/auth/session";
import { refreshFleetStatuses } from "@/lib/services/reservations";
import { PageHeader } from "@/components/ui/misc";
import { TrackingView, type TrackedVehicle } from "@/components/tracking/tracking-view";

export const metadata: Metadata = { title: "Tracking" };

export default async function TrackingPage() {
  await requireStaff("tracking:view");
  await refreshFleetStatuses();
  const [vehicles, branches] = await Promise.all([
    db.vehicle.findMany({
      orderBy: [{ brand: "asc" }, { model: "asc" }],
      include: {
        location: { select: { name: true, latitude: true, longitude: true } },
        reservations: {
          where: { status: "ACTIVE" },
          take: 1,
          include: { customer: { select: { firstName: true, lastName: true } }, pickupLocation: { select: { name: true } }, returnLocation: { select: { name: true } } },
        },
      },
    }),
    db.location.findMany({ where: { isActive: true }, orderBy: { name: "asc" } }),
  ]);

  const tracked: TrackedVehicle[] = vehicles
    .map((v): TrackedVehicle | null => {
      const lat = v.latitude ?? v.location?.latitude;
      const lng = v.longitude ?? v.location?.longitude;
      if (lat == null || lng == null) return null;
      const r = v.reservations[0];
      return {
        id: v.id,
        name: `${v.brand} ${v.model}`,
        status: v.status,
        lat,
        lng,
        detail: v.location ? `Parked at ${v.location.name}` : "No home branch",
        positionUpdatedAt: v.positionUpdatedAt?.toISOString() ?? null,
        rental: r
          ? {
              id: r.id,
              code: r.code,
              customer: `${r.customer.firstName} ${r.customer.lastName}`,
              pickup: r.pickupLocation.name,
              return: r.returnLocation.name,
              pickupAt: r.pickupAt.toISOString(),
              returnAt: r.returnAt.toISOString(),
              days: r.days,
            }
          : null,
      };
    })
    .filter((v): v is TrackedVehicle => v !== null);

  return (
    <>
      <PageHeader title="Tracking" description="Vehicle locations, rental status and branch conditions." />
      <TrackingView vehicles={tracked} branches={branches.map((b) => ({ id: b.id, name: b.name, lat: b.latitude, lng: b.longitude, address: `${b.address}, ${b.city} ${b.postcode ?? ""}`.trim() }))} />
    </>
  );
}
