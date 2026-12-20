import { NextResponse } from "next/server";
import { apiUser, handle, parseJson } from "@/lib/api";
import { paymentSchema } from "@/lib/validation";
import { recordPayment } from "@/lib/services/reservations";

export const POST = handle<RouteContext<"/api/reservations/[id]/payments">>(async (req, ctx) => {
  const user = await apiUser("transactions:write");
  const { id } = await ctx.params;
  const input = await parseJson(req, paymentSchema);
  const tx = await recordPayment(id, { ...input, cardLast4: input.cardLast4 || undefined }, user.id);
  return NextResponse.json(tx, { status: 201 });
});
