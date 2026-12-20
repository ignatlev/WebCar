import "server-only";
import type { ZodType } from "zod";

export class ExternalApiError extends Error {
  constructor(public provider: string, message: string) {
    super(`${provider}: ${message}`);
  }
}

const cache = new Map<string, { at: number; value: unknown }>();

const USER_AGENT = "WebCar/1.0 (university coursework demo; car rental management)";

export async function fetchJson<T>(
  provider: string,
  url: string,
  schema: ZodType<T>,
  opts: { ttlMs?: number; timeoutMs?: number } = {},
): Promise<T> {
  const { ttlMs = 10 * 60 * 1000, timeoutMs = 6000 } = opts;
  const hit = cache.get(url);
  if (hit && Date.now() - hit.at < ttlMs) return hit.value as T;

  let res: Response;
  try {
    res = await fetch(url, {
      headers: { "User-Agent": USER_AGENT, Accept: "application/json" },
      signal: AbortSignal.timeout(timeoutMs),
      cache: "no-store",
    });
  } catch (err) {
    throw new ExternalApiError(provider, err instanceof Error && err.name === "TimeoutError" ? "request timed out" : "network error");
  }
  if (!res.ok) throw new ExternalApiError(provider, `HTTP ${res.status}`);

  const parsed = schema.safeParse(await res.json().catch(() => null));
  if (!parsed.success) throw new ExternalApiError(provider, "unexpected response format");

  cache.set(url, { at: Date.now(), value: parsed.data });
  if (cache.size > 500) cache.delete(cache.keys().next().value!);
  return parsed.data;
}
