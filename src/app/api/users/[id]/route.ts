import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { ApiError, apiUser, handle, parseJson } from "@/lib/api";
import { destroyAllSessionsForUser } from "@/lib/auth/session";
import { logActivity } from "@/lib/activity";

export const PATCH = handle<RouteContext<"/api/users/[id]">>(async (req, ctx) => {
  const admin = await apiUser("users:manage");
  const { id } = await ctx.params;
  const input = await parseJson(req, z.object({ role: z.enum(["ADMIN", "MANAGER", "EMPLOYEE"]).optional(), isActive: z.boolean().optional() }));
  if (id === admin.id) throw new ApiError(409, "You cannot change your own role or deactivate yourself.");
  const user = await db.user.findUnique({ where: { id } });
  if (!user || user.role === "CUSTOMER") throw new ApiError(404, "Staff user not found.");
  const updated = await db.user.update({ where: { id }, data: input });
  await destroyAllSessionsForUser(id);
  await logActivity({ userId: admin.id, action: "user.updated", entityType: "User", entityId: id, message: `${updated.name}: ${input.role ? `role set to ${input.role.toLowerCase()}` : ""}${input.isActive === false ? "deactivated" : input.isActive ? "reactivated" : ""}` });
  return NextResponse.json({ ok: true });
});
