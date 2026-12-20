import "server-only";
import { db } from "@/lib/db";
import { ApiError } from "@/lib/api";
import { slugify } from "@/lib/format";
import { logActivity } from "@/lib/activity";
import type { VehicleInput } from "@/lib/validation";
import { syncVehicleStatus } from "./reservations";

const MANUAL = ["MAINTENANCE", "UNAVAILABLE"];

async function uniqueSlug(base: string, excludeId?: string) {
  let slug = base;
  for (let i = 2; ; i++) {
    const found = await db.vehicle.findUnique({ where: { slug }, select: { id: true } });
    if (!found || found.id === excludeId) return slug;
    slug = `${base}-${i}`;
  }
}

function toData(input: VehicleInput) {
  return {
    brand: input.brand,
    model: input.model,
    year: input.year,
    registrationNumber: input.registrationNumber.replace(/\s+/g, " "),
    vin: input.vin,
    category: input.category,
    fuelType: input.fuelType,
    transmission: input.transmission,
    color: input.color,
    seats: input.seats,
    odometerKm: input.odometerKm,
    dailyRate: input.dailyRate,
    description: input.description,
    imageUrl: input.imageUrl || null,
    locationId: input.locationId || null,
    nextServiceDue: input.nextServiceDue ? new Date(input.nextServiceDue) : null,
  };
}

async function locationCoords(locationId: string | null | undefined) {
  if (!locationId) return null;
  const loc = await db.location.findUnique({ where: { id: locationId } });
  if (!loc) throw new ApiError(422, "Selected location does not exist.", { locationId: "Invalid location" });
  return loc;
}

export async function createVehicle(input: VehicleInput, actorId: string) {
  const loc = await locationCoords(input.locationId);
  const vehicle = await db.vehicle.create({
    data: {
      ...toData(input),
      slug: await uniqueSlug(slugify(`${input.brand} ${input.model} ${input.year}`)),
      status: MANUAL.includes(input.status) ? input.status : "AVAILABLE",
      latitude: loc?.latitude ?? null,
      longitude: loc?.longitude ?? null,
      positionUpdatedAt: loc ? new Date() : null,
    },
  });
  await logActivity({ userId: actorId, action: "vehicle.created", entityType: "Vehicle", entityId: vehicle.id, message: `${vehicle.brand} ${vehicle.model} added to the fleet` });
  return vehicle;
}

export async function updateVehicle(id: string, input: VehicleInput, actorId: string) {
  const existing = await db.vehicle.findUnique({ where: { id } });
  if (!existing) throw new ApiError(404, "Vehicle not found.");
  if (input.odometerKm < existing.odometerKm) {
    throw new ApiError(422, "The odometer reading cannot be reduced.", { odometerKm: `Must be at least ${existing.odometerKm} km` });
  }
  if (MANUAL.includes(input.status) && !MANUAL.includes(existing.status)) {
    const active = await db.reservation.count({ where: { vehicleId: id, status: "ACTIVE" } });
    if (active) throw new ApiError(409, "This vehicle is currently rented. Register its return before taking it out of service.", { status: "Vehicle is on rent" });
  }
  const loc = input.locationId !== existing.locationId ? await locationCoords(input.locationId) : null;
  const slugBase = slugify(`${input.brand} ${input.model} ${input.year}`);

  const vehicle = await db.$transaction(async (tx) => {
    const updated = await tx.vehicle.update({
      where: { id },
      data: {
        ...toData(input),
        slug: existing.slug.startsWith(slugBase) ? existing.slug : await uniqueSlug(slugBase, id),
        status: MANUAL.includes(input.status) ? input.status : "AVAILABLE",
        ...(loc ? { latitude: loc.latitude, longitude: loc.longitude, positionUpdatedAt: new Date() } : {}),
      },
    });
    await syncVehicleStatus(tx, id);
    return updated;
  });
  await logActivity({ userId: actorId, action: "vehicle.updated", entityType: "Vehicle", entityId: id, message: `${vehicle.brand} ${vehicle.model} details updated` });
  return vehicle;
}

export async function deleteVehicle(id: string, actorId: string) {
  const vehicle = await db.vehicle.findUnique({ where: { id }, include: { _count: { select: { reservations: true } } } });
  if (!vehicle) throw new ApiError(404, "Vehicle not found.");
  if (vehicle._count.reservations > 0) {
    throw new ApiError(409, "This vehicle has reservation history, so it cannot be deleted. Set its status to Unavailable to retire it instead.");
  }
  await db.vehicle.delete({ where: { id } });
  await logActivity({ userId: actorId, action: "vehicle.deleted", entityType: "Vehicle", entityId: null, message: `${vehicle.brand} ${vehicle.model} (${vehicle.registrationNumber}) removed from the fleet` });
}
