import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { ApiError, clientIp, handle, parseJson } from "@/lib/api";
import { registerSchema } from "@/lib/validation";
import { safeNext } from "@/lib/safe-redirect";
import { hashPassword } from "@/lib/auth/password";
import { createSession } from "@/lib/auth/session";
import { rateLimit } from "@/lib/rate-limit";
import { logActivity } from "@/lib/activity";

export const POST = handle(async (req) => {
  rateLimit(`register:${clientIp(req)}`, 10, 60 * 60 * 1000);
  const input = await parseJson(req, registerSchema);

  if (input.licenseExpiry < new Date()) {
    throw new ApiError(422, "Your driving licence has expired.", { licenseExpiry: "Licence has expired" });
  }

  const [existingUser, existingCustomer] = await Promise.all([
    db.user.findUnique({ where: { email: input.email } }),
    db.customer.findUnique({ where: { email: input.email } }),
  ]);
  if (existingUser || existingCustomer) {
    throw new ApiError(409, "An account with this email already exists. Sign in instead, or contact us to link your bookings.", {
      email: "Email already registered",
    });
  }

  const passwordHash = await hashPassword(input.password);
  const user = await db.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: { email: input.email, name: `${input.firstName} ${input.lastName}`, passwordHash, role: "CUSTOMER" },
    });
    await tx.customer.create({
      data: {
        userId: user.id,
        firstName: input.firstName,
        lastName: input.lastName,
        email: input.email,
        phone: input.phone,
        licenseNumber: input.licenseNumber.toUpperCase(),
        licenseExpiry: input.licenseExpiry,
      },
    });
    return user;
  });

  await createSession(user.id, { userAgent: req.headers.get("user-agent"), ipAddress: clientIp(req) });
  await logActivity({ userId: user.id, action: "auth.register", entityType: "User", entityId: user.id, message: `New customer ${user.name} registered online` });
  return NextResponse.json({ redirect: safeNext(req.nextUrl.searchParams.get("next"), "CUSTOMER") ?? "/portal" }, { status: 201 });
});
