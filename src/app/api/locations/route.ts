import { COUNTRY } from "@/lib/format";
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { ApiError, apiUser, handle, parseJson } from "@/lib/api";
import { locationSchema } from "@/lib/validation";
import { geocodeAddress } from "@/lib/external/nominatim";
import { ExternalApiError } from "@/lib/external/http";
import { logActivity } from "@/lib/activity";

export const GET = handle(async () => {
  await apiUser();
  const items = await db.location.findMany({ where: { isActive: true }, orderBy: { name: "asc" } });
  return NextResponse.json({ items });
});

export const POST = handle(async (req) => {
  const user = await apiUser("locations:write");
  const input = await parseJson(req, locationSchema);
  const query = [input.address, input.city, input.postcode, COUNTRY].filter(Boolean).join(", ");
  let geo;
  try {
    geo = await geocodeAddress(query);
  } catch (err) {
    if (err instanceof ExternalApiError) throw new ApiError(503, "The map service (OpenStreetMap) is not responding. Please try again shortly.");
    throw err;
  }
  if (!geo) throw new ApiError(422, "This address could not be found on the map. Check the street, city and postal code.", { address: "Address not found" });

  const location = await db.location.create({
    data: { name: input.name, address: input.address, city: input.city, postcode: input.postcode || null, phone: input.phone || null, latitude: geo.latitude, longitude: geo.longitude },
  });
  await logActivity({ userId: user.id, action: "location.created", entityType: "Location", entityId: location.id, message: `Branch ${location.name} added (geocoded via OpenStreetMap)` });
  return NextResponse.json({ ...location, geocodedLabel: geo.label }, { status: 201 });
});
