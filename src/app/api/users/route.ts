import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { apiUser, handle, parseJson } from "@/lib/api";
import { emailSchema, passwordSchema } from "@/lib/validation";
import { hashPassword } from "@/lib/auth/password";
import { logActivity } from "@/lib/activity";

export const POST = handle(async (req) => {
  const admin = await apiUser("users:manage");
  const input = await parseJson(
    req,
    z.object({ name: z.string().trim().min(2, "Name is required").max(80), email: emailSchema, role: z.enum(["ADMIN", "MANAGER", "EMPLOYEE"]), password: passwordSchema }),
  );
  const user = await db.user.create({ data: { name: input.name, email: input.email, role: input.role, passwordHash: await hashPassword(input.password) } });
  await logActivity({ userId: admin.id, action: "user.created", entityType: "User", entityId: user.id, message: `Staff account created for ${user.name} (${user.role.toLowerCase()})` });
  return NextResponse.json({ id: user.id }, { status: 201 });
});
