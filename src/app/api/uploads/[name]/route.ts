import { readFile } from "node:fs/promises";
import path from "node:path";
import { ApiError, handle } from "@/lib/api";

const UPLOAD_DIR = path.join(process.cwd(), "uploads");
const TYPES: Record<string, string> = { jpg: "image/jpeg", png: "image/png", webp: "image/webp" };

export const GET = handle<RouteContext<"/api/uploads/[name]">>(async (_req, ctx) => {
  const { name } = await ctx.params;
  const match = /^([a-f0-9]{32})\.(jpg|png|webp)$/.exec(name);
  if (!match) throw new ApiError(404, "Not found.");
  const data = await readFile(path.join(UPLOAD_DIR, name)).catch(() => null);
  if (!data) throw new ApiError(404, "Not found.");
  return new Response(new Uint8Array(data), {
    headers: { "Content-Type": TYPES[match[2]], "Cache-Control": "public, max-age=31536000, immutable", "X-Content-Type-Options": "nosniff" },
  });
});
