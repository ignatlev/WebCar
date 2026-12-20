import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { apiUser, handle, parseJson } from "@/lib/api";
import { quoteSchema } from "@/lib/validation";
import { buildQuote } from "@/lib/services/reservations";

export const POST = handle(async (req) => {
  await apiUser();
  const input = await parseJson(req, quoteSchema);
  const { quote, deal, vehicle } = await db.$transaction((tx) => buildQuote(tx, input));
  return NextResponse.json({
    quote,
    deal: deal ? { code: deal.code, name: deal.name } : null,
    vehicle: { id: vehicle.id, name: `${vehicle.brand} ${vehicle.model}` },
  });
});
