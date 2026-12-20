import "server-only";
import { z } from "zod";
import { fetchJson } from "./http";

export const DISPLAY_CURRENCIES = ["USD", "GBP", "PLN", "SEK"] as const;

const schema = z.object({
  base: z.string(),
  date: z.string(),
  rates: z.record(z.string(), z.number().positive()),
});

export async function getEurRates(): Promise<{ date: string; rates: Record<string, number> }> {
  const url = `https://api.frankfurter.dev/v1/latest?base=EUR&symbols=${DISPLAY_CURRENCIES.join(",")}`;
  const data = await fetchJson("Frankfurter", url, schema, { ttlMs: 6 * 60 * 60 * 1000 });
  return { date: data.date, rates: data.rates };
}
