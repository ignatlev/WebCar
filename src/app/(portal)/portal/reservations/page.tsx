import type { Metadata } from "next";
import Link from "next/link";
import { ClipboardList } from "lucide-react";
import { db } from "@/lib/db";
import { requireCustomer } from "@/lib/auth/session";
import { Card } from "@/components/ui/card";
import { LinkButton } from "@/components/ui/button";
import { StatusBadge } from "@/components/ui/badge";
import { EmptyState, PageHeader, tableClass as t } from "@/components/ui/misc";
import { formatDateTime, formatMoney } from "@/lib/format";

export const metadata: Metadata = { title: "My reservations" };

export default async function PortalReservationsPage() {
  const user = await requireCustomer();
  const rows = await db.reservation.findMany({
    where: { customerId: user.customerId },
    orderBy: { pickupAt: "desc" },
    include: { vehicle: { select: { brand: true, model: true } }, pickupLocation: { select: { name: true } } },
  });
  return (
    <>
      <PageHeader title="My reservations" description="Upcoming bookings and your full rental history." actions={<LinkButton href="/cars">Book a car</LinkButton>} />
      <Card>
        {rows.length === 0 ? (
          <EmptyState icon={<ClipboardList className="h-6 w-6" />} title="No reservations yet" action={<LinkButton href="/cars">Browse cars</LinkButton>} />
        ) : (
          <div className={t.wrap}>
            <table className={t.table}>
              <caption className="sr-only">My reservations</caption>
              <thead>
                <tr>
                  <th scope="col" className={t.th}>Booking</th>
                  <th scope="col" className={t.th}>Vehicle</th>
                  <th scope="col" className={t.th}>Pickup</th>
                  <th scope="col" className={t.th}>Return</th>
                  <th scope="col" className={`${t.th} text-right`}>Total</th>
                  <th scope="col" className={t.th}>Status</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id} className={t.tr}>
                    <td className={t.td}>
                      <Link href={`/portal/reservations/${r.id}`} className="font-mono text-xs font-semibold text-primary hover:underline">
                        {r.code}
                      </Link>
                    </td>
                    <td className={t.td}>
                      {r.vehicle.brand} {r.vehicle.model}
                    </td>
                    <td className={`${t.td} whitespace-nowrap`}>
                      {formatDateTime(r.pickupAt)}
                      <span className="block text-xs text-muted">{r.pickupLocation.name}</span>
                    </td>
                    <td className={`${t.td} whitespace-nowrap`}>{formatDateTime(r.returnAt)}</td>
                    <td className={`${t.td} text-right font-semibold`}>{formatMoney(r.totalAmount)}</td>
                    <td className={t.td}>
                      <StatusBadge status={r.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </>
  );
}
