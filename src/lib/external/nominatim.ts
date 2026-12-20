import "server-only";
import { z } from "zod";
import { fetchJson } from "./http";

const resultSchema = z.array(
  z.object({
    lat: z.string(),
    lon: z.string(),
    display_name: z.string(),
  }),
);

export type GeocodeResult = { latitude: number; longitude: number; label: string };

export async function geocodeAddress(query: string): Promise<GeocodeResult | null> {
  const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&countrycodes=lv&q=${encodeURIComponent(query)}`;
  const results = await fetchJson("Nominatim", url, resultSchema, { ttlMs: 24 * 60 * 60 * 1000 });
  const first = results[0];
  if (!first) return null;
  const latitude = Number(first.lat);
  const longitude = Number(first.lon);
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude) || Math.abs(latitude) > 90 || Math.abs(longitude) > 180) return null;
  return { latitude, longitude, label: first.display_name };
}
