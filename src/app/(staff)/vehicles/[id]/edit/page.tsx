import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireStaff } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { PageHeader } from "@/components/ui/misc";
import { VehicleForm } from "@/components/vehicles/vehicle-form";

export const metadata: Metadata = { title: "Edit vehicle" };

export default async function EditVehiclePage({ params }: PageProps<"/vehicles/[id]/edit">) {
  await requireStaff("vehicles:write");
  const { id } = await params;
  const [vehicle, locations] = await Promise.all([
    db.vehicle.findUnique({ where: { id } }),
    db.location.findMany({ where: { isActive: true }, select: { id: true, name: true }, orderBy: { name: "asc" } }),
  ]);
  if (!vehicle) notFound();
  return (
    <>
      <PageHeader title={`Edit ${vehicle.brand} ${vehicle.model}`} description={vehicle.registrationNumber} />
      <VehicleForm vehicleId={vehicle.id} initial={vehicle} locations={locations} />
    </>
  );
}
