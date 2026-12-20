import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { ApiError, apiUser, handle, parseJson } from "@/lib/api";
import { vehicleSchema } from "@/lib/validation";
import { deleteVehicle, updateVehicle } from "@/lib/services/vehicle-admin";

type Ctx = RouteContext<"/api/vehicles/[id]">;

export const GET = handle<Ctx>(async (_req, ctx) => {
  await apiUser("vehicles:view");
  const { id } = await ctx.params;
  const vehicle = await db.vehicle.findUnique({ where: { id }, include: { location: true, maintenance: { orderBy: { serviceDate: "desc" } } } });
  if (!vehicle) throw new ApiError(404, "Vehicle not found.");
  return NextResponse.json(vehicle);
});

export const PUT = handle<Ctx>(async (req, ctx) => {
  const user = await apiUser("vehicles:write");
  const { id } = await ctx.params;
  const input = await parseJson(req, vehicleSchema);
  return NextResponse.json(await updateVehicle(id, input, user.id));
});

export const DELETE = handle<Ctx>(async (_req, ctx) => {
  const user = await apiUser("vehicles:delete");
  const { id } = await ctx.params;
  await deleteVehicle(id, user.id);
  return new Response(null, { status: 204 });
});
