import type { Metadata } from "next";
import { db } from "@/lib/db";
import { requireCustomer } from "@/lib/auth/session";
import { DemoNotice, PageHeader } from "@/components/ui/misc";
import { ReservationForm } from "@/components/reservations/reservation-form";
import { str } from "@/lib/search-params";

export const metadata: Metadata = { title: "Book a car" };

export default async function PortalBookPage({ searchParams }: PageProps<"/portal/book">) {
  await requireCustomer();
  const sp = await searchParams;
  const [vehicles, locations] = await Promise.all([
    db.vehicle.findMany({ where: { status: { notIn: ["MAINTENANCE", "UNAVAILABLE"] } }, orderBy: [{ brand: "asc" }, { model: "asc" }], select: { id: true, slug: true, brand: true, model: true, year: true, dailyRate: true, imageUrl: true } }),
    db.location.findMany({ where: { isActive: true }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
  ]);
  const slug = str(sp, "vehicle");
  const preselected = vehicles.find((v) => v.slug === slug || v.id === slug);
  const pickup = str(sp, "pickupAt");
  const ret = str(sp, "returnAt");
  const valid = (v: string) => (v && !Number.isNaN(Date.parse(v)) ? v : undefined);

  return (
    <>
      <PageHeader title="Book a car" description="Choose your dates and extras. Availability is checked live." />
      <ReservationForm
        mode="portal"
        vehicles={vehicles.map((v) => ({ id: v.id, label: `${v.brand} ${v.model} (${v.year})`, dailyRate: v.dailyRate, imageUrl: v.imageUrl }))}
        locations={locations.map((l) => ({ id: l.id, label: l.name }))}
        defaults={{ vehicleId: preselected?.id, pickupAt: valid(pickup), returnAt: valid(ret), locationId: str(sp, "location") || undefined }}
      />
      <DemoNotice className="mt-6">Your booking is created as Pending. Pay online (simulated test checkout) from the booking page to confirm it instantly.</DemoNotice>
    </>
  );
}
