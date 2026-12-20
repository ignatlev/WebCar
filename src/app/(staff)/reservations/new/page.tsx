import type { Metadata } from "next";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/auth/session";
import { PageHeader } from "@/components/ui/misc";
import { ReservationForm } from "@/components/reservations/reservation-form";
import { str } from "@/lib/search-params";

export const metadata: Metadata = { title: "New reservation" };

export default async function NewReservationPage({ searchParams }: PageProps<"/reservations/new">) {
  await requireStaff("reservations:write");
  const sp = await searchParams;
  const [customers, vehicles, locations] = await Promise.all([
    db.customer.findMany({ where: { status: "ACTIVE" }, orderBy: [{ lastName: "asc" }, { firstName: "asc" }], select: { id: true, firstName: true, lastName: true, email: true } }),
    db.vehicle.findMany({ where: { status: { notIn: ["MAINTENANCE", "UNAVAILABLE"] } }, orderBy: [{ brand: "asc" }, { model: "asc" }], select: { id: true, brand: true, model: true, registrationNumber: true, dailyRate: true, imageUrl: true } }),
    db.location.findMany({ where: { isActive: true }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
  ]);
  const pickup = str(sp, "pickupAt");
  return (
    <>
      <PageHeader title="New reservation" description="Prices, availability and promo codes are validated live against the database." />
      <ReservationForm
        customers={customers.map((c) => ({ id: c.id, label: `${c.lastName}, ${c.firstName} — ${c.email}` }))}
        vehicles={vehicles.map((v) => ({ id: v.id, label: `${v.brand} ${v.model} (${v.registrationNumber})`, dailyRate: v.dailyRate, imageUrl: v.imageUrl }))}
        locations={locations.map((l) => ({ id: l.id, label: l.name }))}
        defaults={{
          customerId: str(sp, "customerId") || undefined,
          vehicleId: str(sp, "vehicleId") || undefined,
          pickupAt: pickup && !Number.isNaN(Date.parse(pickup)) ? pickup : undefined,
        }}
      />
    </>
  );
}
