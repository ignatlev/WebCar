import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Mail, Phone } from "lucide-react";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/auth/session";
import { can } from "@/lib/auth/permissions";
import { getReservationDetail } from "@/lib/services/reservation-view";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/badge";
import { DemoNotice } from "@/components/ui/misc";
import { VehiclePhoto } from "@/components/vehicles/vehicle-photo";
import { ReservationActions } from "@/components/reservations/reservation-actions";
import { ReservationSummary } from "@/components/reservations/reservation-summary";
import { BookingStatusPanel } from "@/components/reservations/booking-status";
import { canHandOver } from "@/lib/pricing";
import { formatDateTime, formatMoney } from "@/lib/format";

export const metadata: Metadata = { title: "Reservation" };

export default async function ReservationDetailPage({ params, searchParams }: PageProps<"/reservations/[id]">) {
  const user = await requireStaff("reservations:view");
  const { id } = await params;
  const created = (await searchParams).created === "1";
  const [r, locations] = await Promise.all([
    getReservationDetail(id),
    db.location.findMany({ where: { isActive: true }, select: { id: true, name: true }, orderBy: { name: "asc" } }),
  ]);
  if (!r) notFound();

  return (
    <>
      <Link href="/reservations" className="mb-4 inline-flex items-center gap-1 text-sm text-muted hover:text-ink">
        <ArrowLeft className="h-4 w-4" aria-hidden /> All reservations
      </Link>
      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="font-mono text-2xl font-bold sm:text-3xl">{r.code}</h1>
            <StatusBadge status={r.status} />
          </div>
          <p className="mt-1 text-sm text-muted">
            Created {formatDateTime(r.createdAt)}
            {r.createdBy ? ` by ${r.createdBy.name}` : " online by the customer"}
          </p>
        </div>
        <ReservationActions
          id={r.id}
          status={r.status}
          balance={r.balance}
          returnAt={r.returnAt.toISOString()}
          canHandOver={canHandOver(r.pickupAt)}
          odometerKm={r.vehicle.odometerKm}
          startOdometerKm={r.startOdometerKm}
          returnLocationId={r.returnLocationId}
          locations={locations}
          can={{ write: can(user.role, "reservations:write"), manage: can(user.role, "rentals:manage"), pay: can(user.role, "transactions:write") }}
        />
      </div>
      <BookingStatusPanel
        status={r.status}
        audience="staff"
        created={created}
        pickupAt={r.pickupAt}
        returnAt={r.returnAt}
        actualReturnAt={r.actualReturnAt}
        pickupLocation={r.pickupLocation.name}
        balance={r.balance}
      />

      <div className="mb-6 grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="Vehicle" />
          <CardBody className="flex gap-4">
            <div className="relative h-24 w-36 shrink-0 overflow-hidden rounded-2xl bg-card-muted">
              {r.vehicle.imageUrl && <VehiclePhoto src={r.vehicle.imageUrl} alt="" fill sizes="144px" className="object-cover" />}
            </div>
            <div className="min-w-0">
              <Link href={`/vehicles/${r.vehicle.id}`} className="text-lg font-bold hover:text-primary">
                {r.vehicle.brand} {r.vehicle.model}
              </Link>
              <p className="text-sm text-muted">
                {r.vehicle.registrationNumber} · {r.vehicle.color}
              </p>
              <p className="mt-2 text-sm font-semibold text-primary">{formatMoney(r.dailyRate)} / day (booked rate)</p>
            </div>
          </CardBody>
        </Card>
        <Card>
          <CardHeader title="Customer" />
          <CardBody>
            <Link href={`/customers/${r.customer.id}`} className="text-lg font-bold hover:text-primary">
              {r.customer.firstName} {r.customer.lastName}
            </Link>
            <p className="mt-2 flex items-center gap-2 text-sm text-muted">
              <Mail className="h-4 w-4" aria-hidden /> {r.customer.email}
            </p>
            <p className="mt-1 flex items-center gap-2 text-sm text-muted">
              <Phone className="h-4 w-4" aria-hidden /> {r.customer.phone}
            </p>
            <p className="mt-1 text-sm text-muted">Licence {r.customer.licenseNumber}</p>
          </CardBody>
        </Card>
      </div>

      <ReservationSummary r={r} />

      {r.notes && (
        <Card className="mt-6">
          <CardHeader title="Notes" />
          <CardBody className="whitespace-pre-line text-sm text-muted">{r.notes}</CardBody>
        </Card>
      )}
      <DemoNotice className="mt-6">All payments and refunds in WebCar are simulated for demonstration. No payment provider is connected and no real money is transferred.</DemoNotice>
    </>
  );
}
