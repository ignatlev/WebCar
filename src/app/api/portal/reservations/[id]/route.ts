import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { ApiError, apiUser, handle, parseJson } from "@/lib/api";
import { cancelReservation } from "@/lib/services/reservations";

export const PATCH = handle<RouteContext<"/api/portal/reservations/[id]">>(async (req, ctx) => {
  const user = await apiUser("portal:use");
  const { id } = await ctx.params;
  await parseJson(req, z.object({ action: z.literal("cancel") }));
  const r = await db.reservation.findUnique({ where: { id }, select: { customerId: true } });
  if (!r || r.customerId !== user.customerId) throw new ApiError(404, "Reservation not found.");
  return NextResponse.json(await cancelReservation(id, user.id, "Cancelled by customer online"));
});
