import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { ApiError, apiUser, handle } from "@/lib/api";
import { getWeather } from "@/lib/external/weather";
import { ExternalApiError } from "@/lib/external/http";

export const GET = handle(async (req) => {
  await apiUser();
  const locationId = req.nextUrl.searchParams.get("locationId") ?? "";
  const location = await db.location.findUnique({ where: { id: locationId } });
  if (!location) throw new ApiError(404, "Location not found.");
  try {
    const weather = await getWeather(location.latitude, location.longitude);
    return NextResponse.json({ location: { id: location.id, name: location.name }, source: "Open-Meteo", ...weather });
  } catch (err) {
    if (err instanceof ExternalApiError) throw new ApiError(503, "Weather service unavailable right now.");
    throw err;
  }
});
