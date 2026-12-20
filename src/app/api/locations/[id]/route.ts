import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { ApiError, apiUser, handle } from "@/lib/api";
import { logActivity } from "@/lib/activity";

export const DELETE = handle<RouteContext<"/api/locations/[id]">>(async (_req, ctx) => {
  const user = await apiUser("locations:write");
  const { id } = await ctx.params;
  const location = await db.location.findUnique({ where: { id } });
  if (!location) throw new ApiError(404, "Location not found.");
  const upcoming = await db.reservation.count({
    where: { status: { in: ["PENDING", "CONFIRMED", "ACTIVE"] }, OR: [{ pickupLocationId: id }, { returnLocationId: id }] },
  });
  if (upcoming) throw new ApiError(409, `This branch has ${upcoming} open reservation(s). Move them before closing the branch.`);
  await db.location.update({ where: { id }, data: { isActive: false } });
  await logActivity({ userId: user.id, action: "location.closed", entityType: "Location", entityId: id, message: `Branch ${location.name} closed` });
  return NextResponse.json({ ok: true });
});
