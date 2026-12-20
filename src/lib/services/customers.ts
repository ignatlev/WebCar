import "server-only";
import { db } from "@/lib/db";
import { ApiError } from "@/lib/api";
import { logActivity } from "@/lib/activity";
import type { Prisma } from "@/generated/prisma/client";
import type { CustomerInput } from "@/lib/validation";

export function customerWhere(q?: string, status?: string): Prisma.CustomerWhereInput {
  const and: Prisma.CustomerWhereInput[] = [];
  if (q) {
    const term = q.trim();
    const parts = term.split(/\s+/);
    and.push({
      OR: [
        { firstName: { contains: term } },
        { lastName: { contains: term } },
        { email: { contains: term.toLowerCase() } },
        { phone: { contains: term } },
        ...(parts.length > 1 ? [{ AND: [{ firstName: { contains: parts[0] } }, { lastName: { contains: parts.slice(1).join(" ") } }] }] : []),
      ],
    });
  }
  if (status) and.push({ status: status as never });
  return and.length ? { AND: and } : {};
}

export async function spendByCustomer(ids: string[]) {
  const rows = await db.transaction.groupBy({
    by: ["customerId", "type"],
    where: { customerId: { in: ids }, status: { in: ["COMPLETED", "REFUNDED"] } },
    _sum: { amount: true },
  });
  const map = new Map<string, number>();
  for (const r of rows) {
    map.set(r.customerId, (map.get(r.customerId) ?? 0) + (r.type === "PAYMENT" ? 1 : -1) * (r._sum.amount ?? 0));
  }
  return map;
}

function toData(input: CustomerInput) {
  return {
    firstName: input.firstName,
    lastName: input.lastName,
    email: input.email,
    phone: input.phone,
    address: input.address,
    city: input.city,
    country: input.country,
    dateOfBirth: input.dateOfBirth ? new Date(input.dateOfBirth) : null,
    licenseNumber: input.licenseNumber.toUpperCase(),
    licenseExpiry: input.licenseExpiry,
    licenseCountry: input.licenseCountry,
    status: input.status,
    notes: input.notes,
  };
}

export async function createCustomer(input: CustomerInput, actorId: string) {
  const c = await db.customer.create({ data: toData(input) });
  await logActivity({ userId: actorId, action: "customer.created", entityType: "Customer", entityId: c.id, message: `Customer ${c.firstName} ${c.lastName} added` });
  return c;
}

export async function updateCustomer(id: string, input: CustomerInput, actorId: string) {
  const existing = await db.customer.findUnique({ where: { id } });
  if (!existing) throw new ApiError(404, "Customer not found.");
  const c = await db.$transaction(async (tx) => {
    const c = await tx.customer.update({ where: { id }, data: toData(input) });
    if (c.userId) await tx.user.update({ where: { id: c.userId }, data: { email: c.email, name: `${c.firstName} ${c.lastName}` } });
    return c;
  });
  await logActivity({ userId: actorId, action: "customer.updated", entityType: "Customer", entityId: id, message: `Customer ${c.firstName} ${c.lastName} updated` });
  return c;
}

export async function deleteCustomer(id: string, actorId: string) {
  const c = await db.customer.findUnique({ where: { id }, include: { _count: { select: { reservations: true } } } });
  if (!c) throw new ApiError(404, "Customer not found.");
  if (c._count.reservations > 0) {
    throw new ApiError(409, "This customer has reservations and payment records, which must be kept. Set the customer to Inactive instead.");
  }
  await db.$transaction(async (tx) => {
    await tx.customer.delete({ where: { id } });
    if (c.userId) await tx.user.delete({ where: { id: c.userId } });
  });
  await logActivity({ userId: actorId, action: "customer.deleted", entityType: "Customer", entityId: null, message: `Customer ${c.firstName} ${c.lastName} deleted` });
}
