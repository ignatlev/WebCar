import type { Metadata } from "next";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/auth/session";
import { can } from "@/lib/auth/permissions";
import { PageHeader } from "@/components/ui/misc";
import { DealsManager } from "./deals-manager";

export const metadata: Metadata = { title: "Deals" };

export default async function DealsPage() {
  const user = await requireStaff("deals:view");
  const deals = await db.deal.findMany({
    orderBy: [{ isActive: "desc" }, { endsAt: "desc" }],
    include: { reservations: { where: { status: { not: "CANCELLED" } }, select: { discountAmount: true } } },
  });
  const now = new Date();
  const rows = deals.map(({ reservations, ...d }) => ({
    ...d,
    startsAt: d.startsAt.toISOString(),
    endsAt: d.endsAt.toISOString(),
    totalDiscount: reservations.reduce((s, r) => s + r.discountAmount, 0),
    state: !d.isActive ? "INACTIVE" : now > d.endsAt ? "EXPIRED" : now < d.startsAt ? "UPCOMING" : d.usageLimit !== null && d.usageCount >= d.usageLimit ? "EXPIRED" : "ACTIVE",
  }));
  return (
    <>
      <PageHeader title="Deals" description="Promotional campaigns and discount codes. Codes are validated on the server when a booking is priced." />
      <DealsManager deals={rows} canWrite={can(user.role, "deals:write")} />
    </>
  );
}
