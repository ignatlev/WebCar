import { NextResponse } from "next/server";
import { apiUser, handle, parseJson } from "@/lib/api";
import { vehicleSchema } from "@/lib/validation";
import { listVehicles } from "@/lib/services/vehicles";
import { createVehicle } from "@/lib/services/vehicle-admin";

export const GET = handle(async (req) => {
  await apiUser("vehicles:view");
  const p = req.nextUrl.searchParams;
  const page = Math.max(1, Number(p.get("page")) || 1);
  const result = await listVehicles(
    {
      q: p.get("q") ?? undefined,
      brand: p.get("brand") ?? undefined,
      category: p.get("category") ?? undefined,
      status: p.get("status") ?? undefined,
      sort: p.get("sort") ?? undefined,
    },
    page,
    Math.min(100, Number(p.get("pageSize")) || 12),
  );
  return NextResponse.json(result);
});

export const POST = handle(async (req) => {
  const user = await apiUser("vehicles:write");
  const input = await parseJson(req, vehicleSchema);
  const vehicle = await createVehicle(input, user.id);
  return NextResponse.json(vehicle, { status: 201 });
});
