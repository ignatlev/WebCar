import type { Metadata } from "next";
import { requireStaff } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { PageHeader } from "@/components/ui/misc";
import { VehicleForm } from "@/components/vehicles/vehicle-form";

export const metadata: Metadata = { title: "Add vehicle" };

export default async function NewVehiclePage() {
  await requireStaff("vehicles:write");
  const locations = await db.location.findMany({ where: { isActive: true }, select: { id: true, name: true }, orderBy: { name: "asc" } });
  return (
    <>
      <PageHeader title="Add vehicle" description="Add a new car to the rental fleet." />
      <VehicleForm locations={locations} />
    </>
  );
}
