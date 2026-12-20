import "server-only";
import { NextResponse, type NextRequest } from "next/server";
import { ZodError, type ZodType } from "zod";
import { Prisma } from "@/generated/prisma/client";
import { getCurrentUser, type SessionUser } from "@/lib/auth/session";
import { can, type Permission } from "@/lib/auth/permissions";

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public fields?: Record<string, string>,
  ) {
    super(message);
  }
}

const UNIQUE_FIELDS = ["registrationNumber", "vin", "email", "code", "reference", "slug"];
const UNIQUE_LABELS: Record<string, string> = { registrationNumber: "registration number", vin: "VIN", email: "email", code: "code", reference: "reference", slug: "name" };

export type ApiErrorBody = { error: string; fields?: Record<string, string> };

type Handler<C> = (req: NextRequest, ctx: C) => Promise<Response>;

export function handle<C>(fn: Handler<C>): Handler<C> {
  return async (req, ctx) => {
    try {
      if (!["GET", "HEAD", "OPTIONS"].includes(req.method)) assertSameOrigin(req);
      return await fn(req, ctx);
    } catch (err) {
      return errorResponse(err);
    }
  };
}

export const OVERLAP_MESSAGE = "This vehicle is already booked for part of the selected period. Please choose other dates or another vehicle.";

export function toBookingRuleError(err: unknown): ApiError | null {
  const seen = new Set<unknown>();
  let text = "";
  let cur: unknown = err;
  while (cur && !seen.has(cur)) {
    seen.add(cur);
    if (cur instanceof Error) text += ` ${cur.message}`;
    try {
      text += ` ${JSON.stringify(cur)}`;
    } catch {
    }
    cur = (cur as { cause?: unknown }).cause;
  }
  if (text.includes("WEBCAR_RESERVATION_OVERLAP")) return new ApiError(409, OVERLAP_MESSAGE, { pickupAt: "Dates not available" });
  if (text.includes("WEBCAR_RESERVATION_INVALID_PERIOD")) return new ApiError(422, "The return time must be after the pickup time.", { returnAt: "Must be after pickup" });
  return null;
}

export function errorResponse(err: unknown): NextResponse<ApiErrorBody> {
  const ruleError = err instanceof ApiError ? null : toBookingRuleError(err);
  if (ruleError) err = ruleError;
  if (err instanceof ApiError) {
    return NextResponse.json({ error: err.message, fields: err.fields }, { status: err.status });
  }
  if (err instanceof ZodError) {
    const fields: Record<string, string> = {};
    for (const issue of err.issues) {
      const key = issue.path.join(".") || "form";
      if (!fields[key]) fields[key] = issue.message;
    }
    return NextResponse.json({ error: "Please correct the highlighted fields.", fields }, { status: 422 });
  }
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === "P2002") {
      const haystack = `${JSON.stringify(err.meta ?? {})} ${err.message}`;
      const field = UNIQUE_FIELDS.find((f) => haystack.includes(f)) ?? "form";
      return NextResponse.json(
        { error: `A record with this ${UNIQUE_LABELS[field] ?? "value"} already exists.`, fields: { [field]: "Already in use" } },
        { status: 409 },
      );
    }
    if (err.code === "P2025") return NextResponse.json({ error: "Record not found." }, { status: 404 });
    if (err.code === "P2003" || err.code === "P2014") {
      return NextResponse.json({ error: "This record is still referenced by other records." }, { status: 409 });
    }
  }
  console.error("[api] unhandled error", err);
  return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 });
}

export function assertSameOrigin(req: NextRequest) {
  const origin = req.headers.get("origin");
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  if (!origin || !host) throw new ApiError(403, "Missing origin header.");
  let originHost: string;
  try {
    originHost = new URL(origin).host;
  } catch {
    throw new ApiError(403, "Invalid origin.");
  }
  if (originHost !== host) throw new ApiError(403, "Cross-site request blocked.");
}

export async function apiUser(permission?: Permission): Promise<SessionUser> {
  const user = await getCurrentUser();
  if (!user) throw new ApiError(401, "You must be signed in.");
  if (permission && !can(user.role, permission)) throw new ApiError(403, "You do not have permission to do this.");
  return user;
}

export async function parseJson<T>(req: NextRequest, schema: ZodType<T>): Promise<T> {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    throw new ApiError(400, "Request body must be valid JSON.");
  }
  return schema.parse(body);
}

export function clientIp(req: NextRequest): string {
  return req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || "local";
}
