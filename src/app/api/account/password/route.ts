import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { ApiError, apiUser, handle, parseJson } from "@/lib/api";
import { passwordSchema } from "@/lib/validation";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { createSession, destroyAllSessionsForUser } from "@/lib/auth/session";
import { rateLimit } from "@/lib/rate-limit";

export const POST = handle(async (req) => {
  const user = await apiUser();
  rateLimit(`password:${user.id}`, 5, 15 * 60 * 1000);
  const input = await parseJson(req, z.object({ currentPassword: z.string().min(1, "Enter your current password").max(128), newPassword: passwordSchema }));
  const record = await db.user.findUniqueOrThrow({ where: { id: user.id } });
  if (!(await verifyPassword(input.currentPassword, record.passwordHash))) {
    throw new ApiError(422, "Current password is incorrect.", { currentPassword: "Incorrect password" });
  }
  if (input.currentPassword === input.newPassword) throw new ApiError(422, "Choose a different password.", { newPassword: "Same as current password" });
  await db.user.update({ where: { id: user.id }, data: { passwordHash: await hashPassword(input.newPassword) } });
  await destroyAllSessionsForUser(user.id);
  await createSession(user.id, { userAgent: req.headers.get("user-agent") });
  return NextResponse.json({ ok: true });
});
