import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { ApiError, clientIp, handle, parseJson } from "@/lib/api";
import { loginSchema } from "@/lib/validation";
import { safeNext } from "@/lib/safe-redirect";
import { verifyPassword } from "@/lib/auth/password";
import { createSession, destroySession } from "@/lib/auth/session";
import { rateLimit, resetRateLimit } from "@/lib/rate-limit";
import { logActivity } from "@/lib/activity";

const DUMMY_HASH = "$2b$12$xZ.SAqhFqocQRtFjAi8PkeA/b7QO1lr9qw4J87ugWHSyjVkDRzx..";

export const POST = handle(async (req) => {
  const ip = clientIp(req);
  rateLimit(`login-ip:${ip}`, 30, 15 * 60 * 1000);
  const { email, password } = await parseJson(req, loginSchema);
  rateLimit(`login:${email}`, 5, 15 * 60 * 1000);

  const user = await db.user.findUnique({ where: { email } });
  const ok = await verifyPassword(password, user?.passwordHash ?? DUMMY_HASH);
  if (!user || !ok || !user.isActive) {
    throw new ApiError(401, "Incorrect email or password.");
  }

  resetRateLimit(`login:${email}`);
  await destroySession();
  await createSession(user.id, { userAgent: req.headers.get("user-agent"), ipAddress: ip });
  await logActivity({ userId: user.id, action: "auth.login", entityType: "User", entityId: user.id, message: `${user.name} signed in` });

  const next = safeNext(req.nextUrl.searchParams.get("next"), user.role);
  return NextResponse.json({ redirect: next ?? (user.role === "CUSTOMER" ? "/portal" : "/dashboard") });
});
