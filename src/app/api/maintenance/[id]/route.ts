import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { ApiError, apiUser, handle, parseJson } from "@/lib/api";

type Ctx = RouteContext<"/api/maintenance/[id]">;

export const PATCH = handle<Ctx>(async (req, ctx) => {
  await apiUser("maintenance:write");
  const { id } = await ctx.params;
  const { status } = await parseJson(req, z.object({ status: z.enum(["SCHEDULED", "IN_PROGRESS", "COMPLETED"]) }));
  const record = await db.maintenanceRecord.findUnique({ where: { id } });
  if (!record) throw new ApiError(404, "Maintenance record not found.");
  return NextResponse.json(await db.maintenanceRecord.update({ where: { id }, data: { status } }));
});

export const DELETE = handle<Ctx>(async (_req, ctx) => {
  await apiUser("vehicles:delete");
  const { id } = await ctx.params;
  await db.maintenanceRecord.delete({ where: { id } });
  return new Response(null, { status: 204 });
});
