import { NextResponse } from "next/server";
import { apiUser, handle } from "@/lib/api";
import { refundTransaction } from "@/lib/services/reservations";

export const POST = handle<RouteContext<"/api/transactions/[id]/refund">>(async (_req, ctx) => {
  const user = await apiUser("transactions:refund");
  const { id } = await ctx.params;
  return NextResponse.json(await refundTransaction(id, user.id), { status: 201 });
});
