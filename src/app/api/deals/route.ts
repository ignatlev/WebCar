import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { apiUser, handle, parseJson } from "@/lib/api";
import { dealSchema } from "@/lib/validation";
import { logActivity } from "@/lib/activity";

export const POST = handle(async (req) => {
  const user = await apiUser("deals:write");
  const d = await parseJson(req, dealSchema);
  const deal = await db.deal.create({
    data: { ...d, usageLimit: d.usageLimit === "" || d.usageLimit == null ? null : Number(d.usageLimit) },
  });
  await logActivity({ userId: user.id, action: "deal.created", entityType: "Deal", entityId: deal.id, message: `Promo code ${deal.code} created` });
  return NextResponse.json(deal, { status: 201 });
});
