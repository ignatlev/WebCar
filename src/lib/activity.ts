import "server-only";
import { db } from "@/lib/db";

export async function logActivity(input: {
  userId?: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  message: string;
}) {
  await db.activityLog.create({
    data: {
      userId: input.userId ?? null,
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId ?? null,
      message: input.message.slice(0, 500),
    },
  });
}
