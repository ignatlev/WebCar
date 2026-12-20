import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { ApiError, apiUser, handle, parseJson } from "@/lib/api";
import { dealSchema } from "@/lib/validation";
import { logActivity } from "@/lib/activity";

type Ctx = RouteContext<"/api/deals/[id]">;

export const PUT = handle<Ctx>(async (req, ctx) => {
  const user = await apiUser("deals:write");
  const { id } = await ctx.params;
  const d = await parseJson(req, dealSchema);
  const usageLimit = d.usageLimit === "" || d.usageLimit == null ? null : Number(d.usageLimit);
  const existing = await db.deal.findUnique({ where: { id } });
  if (!existing) throw new ApiError(404, "Deal not found.");
  if (usageLimit !== null && usageLimit < existing.usageCount) {
    throw new ApiError(422, `Usage limit cannot be below the ${existing.usageCount} times already used.`, { usageLimit: "Below current usage" });
  }
  const deal = await db.deal.update({ where: { id }, data: { ...d, usageLimit } });
  await logActivity({ userId: user.id, action: "deal.updated", entityType: "Deal", entityId: id, message: `Promo code ${deal.code} updated` });
  return NextResponse.json(deal);
});

export const PATCH = handle<Ctx>(async (req, ctx) => {
  const user = await apiUser("deals:write");
  const { id } = await ctx.params;
  const { isActive } = await parseJson(req, z.object({ isActive: z.boolean() }));
  const deal = await db.deal.update({ where: { id }, data: { isActive } });
  await logActivity({ userId: user.id, action: "deal.toggled", entityType: "Deal", entityId: id, message: `Promo code ${deal.code} ${isActive ? "activated" : "paused"}` });
  return NextResponse.json(deal);
});

export const DELETE = handle<Ctx>(async (_req, ctx) => {
  const user = await apiUser("deals:write");
  const { id } = await ctx.params;
  const deal = await db.deal.findUnique({ where: { id }, include: { _count: { select: { reservations: true } } } });
  if (!deal) throw new ApiError(404, "Deal not found.");
  if (deal._count.reservations > 0) throw new ApiError(409, "This promo code has been used in reservations, so it is kept for the price history. Pause it instead.");
  await db.deal.delete({ where: { id } });
  await logActivity({ userId: user.id, action: "deal.deleted", entityType: "Deal", entityId: null, message: `Promo code ${deal.code} deleted` });
  return new Response(null, { status: 204 });
});
