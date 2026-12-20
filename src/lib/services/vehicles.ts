import "server-only";
import { db } from "@/lib/db";
import type { Prisma } from "@/generated/prisma/client";
import { BLOCKING_STATUSES } from "./reservations";

export type VehicleFilters = {
  q?: string;
  brand?: string;
  category?: string;
  status?: string;
  fuelType?: string;
  transmission?: string;
  locationId?: string;
  sort?: string;
  availableFrom?: Date;
  availableTo?: Date;
};

export const VEHICLE_SORTS: Record<string, { label: string; orderBy: Prisma.VehicleOrderByWithRelationInput[] }> = {
  newest: { label: "Newest first", orderBy: [{ createdAt: "desc" }] },
  "price-asc": { label: "Price: low to high", orderBy: [{ dailyRate: "asc" }] },
  "price-desc": { label: "Price: high to low", orderBy: [{ dailyRate: "desc" }] },
  brand: { label: "Brand A–Z", orderBy: [{ brand: "asc" }, { model: "asc" }] },
  year: { label: "Year (newest)", orderBy: [{ year: "desc" }] },
  odometerKm: { label: "Lowest odometer (km)", orderBy: [{ odometerKm: "asc" }] },
};

export function vehicleWhere(f: VehicleFilters): Prisma.VehicleWhereInput {
  const and: Prisma.VehicleWhereInput[] = [];
  if (f.q) {
    const q = f.q.trim();
    and.push({
      OR: [
        { brand: { contains: q } },
        { model: { contains: q } },
        { registrationNumber: { contains: q.toUpperCase() } },
        { vin: { contains: q.toUpperCase() } },
        { color: { contains: q } },
      ],
    });
  }
  if (f.brand) and.push({ brand: f.brand });
  if (f.category) and.push({ category: f.category as never });
  if (f.status) and.push({ status: f.status as never });
  if (f.fuelType) and.push({ fuelType: f.fuelType as never });
  if (f.transmission) and.push({ transmission: f.transmission as never });
  if (f.locationId) and.push({ locationId: f.locationId });
  if (f.availableFrom && f.availableTo && f.availableTo > f.availableFrom) {
    and.push({ status: { notIn: ["MAINTENANCE", "UNAVAILABLE"] } });
    and.push({
      reservations: {
        none: { status: { in: BLOCKING_STATUSES }, pickupAt: { lt: f.availableTo }, returnAt: { gt: f.availableFrom } },
      },
    });
  }
  return and.length ? { AND: and } : {};
}

export async function listVehicles(f: VehicleFilters, page = 1, pageSize = 12) {
  const where = vehicleWhere(f);
  const orderBy = (VEHICLE_SORTS[f.sort ?? ""] ?? VEHICLE_SORTS.newest).orderBy;
  const [total, items] = await Promise.all([
    db.vehicle.count({ where }),
    db.vehicle.findMany({ where, orderBy, skip: (page - 1) * pageSize, take: pageSize, include: { location: { select: { name: true } } } }),
  ]);
  return { total, items, pageCount: Math.max(1, Math.ceil(total / pageSize)) };
}

export async function vehicleFilterOptions() {
  const [brands, locations] = await Promise.all([
    db.vehicle.findMany({ distinct: ["brand"], select: { brand: true }, orderBy: { brand: "asc" } }),
    db.location.findMany({ where: { isActive: true }, select: { id: true, name: true }, orderBy: { name: "asc" } }),
  ]);
  return { brands: brands.map((b) => b.brand), locations };
}
