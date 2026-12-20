import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { ApiError, apiUser, handle, parseJson } from "@/lib/api";
import { customerSchema } from "@/lib/validation";
import { updateCustomer } from "@/lib/services/customers";

export const PUT = handle(async (req) => {
  const user = await apiUser("portal:use");
  if (!user.customerId) throw new ApiError(403, "No customer profile is linked to this account.");
  const input = await parseJson(req, customerSchema);
  const current = await db.customer.findUniqueOrThrow({ where: { id: user.customerId } });
  const updated = await updateCustomer(user.customerId, { ...input, status: current.status, notes: current.notes }, user.id);
  return NextResponse.json({ id: updated.id });
});
