import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, CalendarPlus, Pencil } from "lucide-react";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/auth/session";
import { can } from "@/lib/auth/permissions";
import { syncVehicleStatus } from "@/lib/services/reservations";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { LinkButton } from "@/components/ui/button";
import { StatusBadge } from "@/components/ui/badge";
import { EmptyState, tableClass as t } from "@/components/ui/misc";
import { VehiclePhoto } from "@/components/vehicles/vehicle-photo";
import { formatDate, formatDateTime, formatMoney, titleCase, formatKm } from "@/lib/format";
import { MaintenancePanel } from "./maintenance-panel";
import { AvailabilityCalendar } from "@/components/reservations/availability-calendar";
import { DeleteVehicleButton } from "./delete-vehicle-button";

export const metadata: Metadata = { title: "Vehicle details" };

export default async function VehicleDetailPage({ params }: PageProps<"/vehicles/[id]">) {
  const user = await requireStaff("vehicles:view");
  const { id } = await params;
  await db.$transaction((tx) => syncVehicleStatus(tx, id));
  const vehicle = await db.vehicle.findUnique({
    where: { id },
    include: {
      location: true,
      maintenance: { orderBy: { serviceDate: "desc" } },
      reservations: {
        orderBy: { pickupAt: "desc" },
        take: 15,
        include: { customer: { select: { id: true, firstName: true, lastName: true } } },
      },
      _count: { select: { reservations: { where: { status: { not: "CANCELLED" } } } } },
    },
  });
  if (!vehicle) notFound();

  const revenue = await db.reservation.aggregate({ where: { vehicleId: id, status: "COMPLETED" }, _sum: { totalAmount: true } });
  const specs: [string, string][] = [
    ["Year", String(vehicle.year)],
    ["Category", titleCase(vehicle.category)],
    ["Fuel", titleCase(vehicle.fuelType)],
    ["Transmission", titleCase(vehicle.transmission)],
    ["Colour", vehicle.color],
    ["Seats", String(vehicle.seats)],
    ["Odometer", formatKm(vehicle.odometerKm)],
    ["Registration", vehicle.registrationNumber],
    ["VIN", vehicle.vin],
    ["Home branch", vehicle.location?.name ?? "—"],
    ["Next service", vehicle.nextServiceDue ? formatDate(vehicle.nextServiceDue) : "—"],
  ];

  return (
    <>
      <Link href="/vehicles" className="mb-4 inline-flex items-center gap-1 text-sm text-muted hover:text-ink">
        <ArrowLeft className="h-4 w-4" aria-hidden /> All vehicles
      </Link>
      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-bold sm:text-3xl">
              {vehicle.brand} {vehicle.model}
            </h1>
            <StatusBadge status={vehicle.status} />
          </div>
          <p className="mt-1 text-muted">
            {formatMoney(vehicle.dailyRate)} per day · {vehicle._count.reservations} rentals · {formatMoney(revenue._sum.totalAmount ?? 0)} earned
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {can(user.role, "reservations:write") && !["MAINTENANCE", "UNAVAILABLE"].includes(vehicle.status) && (
            <LinkButton href={`/reservations/new?vehicleId=${vehicle.id}`} icon={<CalendarPlus className="h-4 w-4" />}>
              New reservation
            </LinkButton>
          )}
          {can(user.role, "vehicles:write") && (
            <LinkButton href={`/vehicles/${vehicle.id}/edit`} variant="outline" icon={<Pencil className="h-4 w-4" />}>
              Edit
            </LinkButton>
          )}
          {can(user.role, "vehicles:delete") && <DeleteVehicleButton id={vehicle.id} name={`${vehicle.brand} ${vehicle.model}`} />}
        </div>
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <Card className="overflow-hidden">
          <div className="relative aspect-[16/9] bg-card-muted">
            {vehicle.imageUrl ? (
              <VehiclePhoto src={vehicle.imageUrl} alt={`${vehicle.color} ${vehicle.brand} ${vehicle.model}`} fill priority sizes="(max-width: 1280px) 100vw, 60vw" className="object-cover" />
            ) : (
              <EmptyState title="No photo" description="Edit the vehicle to upload one." />
            )}
          </div>
          {vehicle.description && <p className="p-5 text-sm leading-relaxed text-muted sm:p-6">{vehicle.description}</p>}
        </Card>
        <Card>
          <CardHeader title="Specifications" />
          <CardBody>
            <dl className="divide-y divide-line">
              {specs.map(([k, v]) => (
                <div key={k} className="flex justify-between gap-4 py-2.5 text-sm">
                  <dt className="text-muted">{k}</dt>
                  <dd className="text-right font-medium">{v}</dd>
                </div>
              ))}
            </dl>
          </CardBody>
        </Card>
      </div>

      <Card className="mt-6">
        <CardHeader title="Availability" description="Pending, confirmed and active bookings hold the vehicle. Cancelled bookings release their dates." />
        <CardBody>
          <AvailabilityCalendar vehicleId={vehicle.id} />
        </CardBody>
      </Card>

      <Card className="mt-6">
        <CardHeader title="Rental history" description="Most recent 15 reservations" />
        {vehicle.reservations.length === 0 ? (
          <EmptyState title="No reservations yet" />
        ) : (
          <div className={`${t.wrap} mt-3`}>
            <table className={t.table}>
              <thead>
                <tr>
                  <th scope="col" className={t.th}>Code</th>
                  <th scope="col" className={t.th}>Customer</th>
                  <th scope="col" className={t.th}>Pickup</th>
                  <th scope="col" className={t.th}>Return</th>
                  <th scope="col" className={`${t.th} text-right`}>Total</th>
                  <th scope="col" className={t.th}>Status</th>
                </tr>
              </thead>
              <tbody>
                {vehicle.reservations.map((r) => (
                  <tr key={r.id} className={t.tr}>
                    <td className={t.td}>
                      <Link href={`/reservations/${r.id}`} className="font-mono text-xs font-semibold text-primary hover:underline">
                        {r.code}
                      </Link>
                    </td>
                    <td className={t.td}>
                      <Link href={`/customers/${r.customer.id}`} className="hover:text-primary">
                        {r.customer.firstName} {r.customer.lastName}
                      </Link>
                    </td>
                    <td className={t.td}>{formatDateTime(r.pickupAt)}</td>
                    <td className={t.td}>{formatDateTime(r.returnAt)}</td>
                    <td className={`${t.td} text-right font-semibold`}>{formatMoney(r.totalAmount)}</td>
                    <td className={t.td}>
                      <StatusBadge status={r.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <MaintenancePanel
        vehicleId={vehicle.id}
        canWrite={can(user.role, "maintenance:write")}
        canDelete={can(user.role, "vehicles:delete")}
        records={vehicle.maintenance.map((m) => ({ ...m, serviceDate: m.serviceDate.toISOString(), createdAt: m.createdAt.toISOString() }))}
      />
    </>
  );
}
