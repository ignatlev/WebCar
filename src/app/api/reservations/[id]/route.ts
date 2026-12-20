import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { ApiError, apiUser, handle, parseJson } from "@/lib/api";
import { can } from "@/lib/auth/permissions";
import {
  cancelReservation,
  confirmReservation,
  extendRental,
  recordAdditionalCharge,
  returnVehicle,
  startRental,
} from "@/lib/services/reservations";

type Ctx = RouteContext<"/api/reservations/[id]">;

export const GET = handle<Ctx>(async (_req, ctx) => {
  const user = await apiUser();
  const { id } = await ctx.params;
  const r = await db.reservation.findUnique({ where: { id }, include: { vehicle: true, charges: true } });
  if (!r || (!can(user.role, "reservations:view") && r.customerId !== user.customerId)) throw new ApiError(404, "Reservation not found.");
  return NextResponse.json(r);
});

const actionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("confirm") }),
  z.object({ action: z.literal("start"), startOdometerKm: z.coerce.number().int().min(0).optional() }),
  z.object({
    action: z.literal("return"),
    endOdometerKm: z.coerce.number().int().min(0, "Enter the odometer reading"),
    returnLocationId: z.string().max(40).optional(),
  }),
  z.object({ action: z.literal("extend"), returnAt: z.coerce.date({ error: "Enter a valid date" }) }),
  z.object({
    action: z.literal("charge"),
    description: z.string().trim().min(2, "Describe the charge").max(120),
    amount: z.coerce.number().int().min(1, "Amount must be positive").max(10_000_00, "Amount is too large"),
  }),
  z.object({ action: z.literal("cancel"), reason: z.string().trim().max(300).default("") }),
]);

export const PATCH = handle<Ctx>(async (req, ctx) => {
  const { id } = await ctx.params;
  const body = await parseJson(req, actionSchema);
  const permission = body.action === "confirm" || body.action === "cancel" ? "reservations:write" : "rentals:manage";
  const user = await apiUser(permission);

  switch (body.action) {
    case "confirm":
      return NextResponse.json(await confirmReservation(id, user.id));
    case "start":
      return NextResponse.json(await startRental(id, user.id, body.startOdometerKm));
    case "return":
      return NextResponse.json(await returnVehicle(id, { endOdometerKm: body.endOdometerKm, returnLocationId: body.returnLocationId }, user.id));
    case "extend":
      return NextResponse.json(await extendRental(id, body.returnAt, user.id));
    case "charge":
      await recordAdditionalCharge(id, body.description, body.amount, user.id);
      return NextResponse.json({ ok: true });
    case "cancel":
      return NextResponse.json(await cancelReservation(id, user.id, body.reason));
  }
});
