import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { ApiError, apiUser, handle, parseJson } from "@/lib/api";
import { customerSchema } from "@/lib/validation";
import { deleteCustomer, updateCustomer } from "@/lib/services/customers";

type Ctx = RouteContext<"/api/customers/[id]">;

export const GET = handle<Ctx>(async (_req, ctx) => {
  await apiUser("customers:view");
  const { id } = await ctx.params;
  const customer = await db.customer.findUnique({ where: { id } });
  if (!customer) throw new ApiError(404, "Customer not found.");
  return NextResponse.json(customer);
});

export const PUT = handle<Ctx>(async (req, ctx) => {
  const user = await apiUser("customers:write");
  const { id } = await ctx.params;
  const input = await parseJson(req, customerSchema);
  return NextResponse.json(await updateCustomer(id, input, user.id));
});

export const DELETE = handle<Ctx>(async (_req, ctx) => {
  const user = await apiUser("customers:delete");
  const { id } = await ctx.params;
  await deleteCustomer(id, user.id);
  return new Response(null, { status: 204 });
});
