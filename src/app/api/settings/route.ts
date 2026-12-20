import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { apiUser, handle, parseJson } from "@/lib/api";
import { logActivity } from "@/lib/activity";
import { settingsSchema } from "@/lib/validation";


export const PUT = handle(async (req) => {
  const user = await apiUser("settings:manage");
  const input = await parseJson(req, settingsSchema);
  await db.$transaction(
    Object.entries(input).map(([key, value]) => db.setting.upsert({ where: { key }, create: { key, value: String(value) }, update: { value: String(value) } })),
  );
  await logActivity({ userId: user.id, action: "settings.updated", entityType: "Setting", message: "Company settings updated" });
  return NextResponse.json({ ok: true });
});
