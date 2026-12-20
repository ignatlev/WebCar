import { NextResponse } from "next/server";
import { ApiError, handle } from "@/lib/api";
import { getEurRates } from "@/lib/external/currency";
import { ExternalApiError } from "@/lib/external/http";

export const GET = handle(async () => {
  try {
    const data = await getEurRates();
    return NextResponse.json({ base: "EUR", source: "Frankfurter (European Central Bank)", ...data }, { headers: { "Cache-Control": "public, max-age=3600" } });
  } catch (err) {
    if (err instanceof ExternalApiError) throw new ApiError(503, "Exchange rates unavailable right now.");
    throw err;
  }
});
