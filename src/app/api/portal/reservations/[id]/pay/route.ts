import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { ApiError, apiUser, handle, parseJson } from "@/lib/api";
import { paidAmount, recordPayment } from "@/lib/services/reservations";

export const POST = handle<RouteContext<"/api/portal/reservations/[id]/pay">>(async (req, ctx) => {
  const user = await apiUser("portal:use");
  const { id } = await ctx.params;
  const { cardLast4 } = await parseJson(req, z.object({ cardLast4: z.string().regex(/^\d{4}$/, "Enter the last 4 digits") }));
  const r = await db.reservation.findUnique({ where: { id }, select: { customerId: true, totalAmount: true } });
  if (!r || r.customerId !== user.customerId) throw new ApiError(404, "Reservation not found.");
  const outstanding = r.totalAmount - (await paidAmount(db, id));
  const tx = await recordPayment(id, { amount: outstanding, method: "CARD", cardLast4, note: "Online payment by customer (simulated)" }, user.id);
  return NextResponse.json({ reference: tx.reference }, { status: 201 });
});
