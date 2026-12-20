import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { apiUser, handle, parseJson } from "@/lib/api";
import { customerSchema } from "@/lib/validation";
import { createCustomer, customerWhere } from "@/lib/services/customers";

export const GET = handle(async (req) => {
  await apiUser("customers:view");
  const p = req.nextUrl.searchParams;
  const items = await db.customer.findMany({
    where: customerWhere(p.get("q") ?? undefined, p.get("status") ?? undefined),
    orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
    take: Math.min(50, Number(p.get("take")) || 20),
    select: { id: true, firstName: true, lastName: true, email: true, phone: true, status: true },
  });
  return NextResponse.json({ items });
});

export const POST = handle(async (req) => {
  const user = await apiUser("customers:write");
  const input = await parseJson(req, customerSchema);
  return NextResponse.json(await createCustomer(input, user.id), { status: 201 });
});
