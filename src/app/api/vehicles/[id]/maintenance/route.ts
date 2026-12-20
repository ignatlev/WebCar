import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { ApiError, apiUser, handle, parseJson } from "@/lib/api";
import { maintenanceSchema } from "@/lib/validation";
import { logActivity } from "@/lib/activity";

export const POST = handle<RouteContext<"/api/vehicles/[id]/maintenance">>(async (req, ctx) => {
  const user = await apiUser("maintenance:write");
  const { id } = await ctx.params;
  const input = await parseJson(req, maintenanceSchema);
  const vehicle = await db.vehicle.findUnique({ where: { id } });
  if (!vehicle) throw new ApiError(404, "Vehicle not found.");

  const record = await db.maintenanceRecord.create({
    data: { vehicleId: id, type: input.type, description: input.description, cost: input.cost, odometerKm: input.odometerKm ?? null, status: input.status, serviceDate: input.serviceDate },
  });
  await logActivity({ userId: user.id, action: "maintenance.created", entityType: "Vehicle", entityId: id, message: `${input.type} logged for ${vehicle.brand} ${vehicle.model}` });
  return NextResponse.json(record, { status: 201 });
});
