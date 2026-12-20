import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { requireCustomer } from "@/lib/auth/session";
import { getReservationDetail } from "@/lib/services/reservation-view";
import { Card, CardBody } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/badge";
import { DemoNotice } from "@/components/ui/misc";
import { VehiclePhoto } from "@/components/vehicles/vehicle-photo";
import { ReservationSummary } from "@/components/reservations/reservation-summary";
import { BookingStatusPanel } from "@/components/reservations/booking-status";
import { PortalBookingActions } from "./portal-actions";

export const metadata: Metadata = { title: "Booking details" };

export default async function PortalReservationPage({ params, searchParams }: PageProps<"/portal/reservations/[id]">) {
  const user = await requireCustomer();
  const { id } = await params;
  const created = (await searchParams).created === "1";
  const r = await getReservationDetail(id);
  if (!r || r.customerId !== user.customerId) notFound();

  return (
    <>
      <Link href="/portal/reservations" className="mb-4 inline-flex items-center gap-1 text-sm text-muted hover:text-ink">
        <ArrowLeft className="h-4 w-4" aria-hidden /> My reservations
      </Link>
      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-bold sm:text-3xl">
              {r.vehicle.brand} {r.vehicle.model}
            </h1>
            <StatusBadge status={r.status} />
          </div>
          <p className="mt-1 font-mono text-sm text-muted">Booking {r.code}</p>
        </div>
        <PortalBookingActions id={r.id} status={r.status} balance={r.balance} />
      </div>
      <BookingStatusPanel
        status={r.status}
        audience="customer"
        created={created}
        pickupAt={r.pickupAt}
        returnAt={r.returnAt}
        actualReturnAt={r.actualReturnAt}
        pickupLocation={r.pickupLocation.name}
        balance={r.balance}
      />
      <Card className="mb-6 overflow-hidden">
        <div className="grid md:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)]">
          <div className="relative aspect-[16/10] bg-card-muted">
            {r.vehicle.imageUrl && <VehiclePhoto src={r.vehicle.imageUrl} alt={`${r.vehicle.brand} ${r.vehicle.model}`} fill sizes="(max-width: 768px) 100vw, 40vw" className="object-cover" />}
          </div>
          <CardBody className="text-sm">
            <p className="text-muted">{r.vehicle.description}</p>
            <p className="mt-3">
              {r.vehicle.year} · {r.vehicle.color} · {r.vehicle.seats} seats · {r.vehicle.transmission === "AUTOMATIC" ? "Automatic" : "Manual"}
            </p>
          </CardBody>
        </div>
      </Card>
      <ReservationSummary r={r} />
      <DemoNotice className="mt-6">Online payments in WebCar are a simulated test checkout: no card is charged and no money is transferred.</DemoNotice>
    </>
  );
}
