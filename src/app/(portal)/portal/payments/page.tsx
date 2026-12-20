import type { Metadata } from "next";
import Link from "next/link";
import { Receipt } from "lucide-react";
import { db } from "@/lib/db";
import { requireCustomer } from "@/lib/auth/session";
import { Card } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/badge";
import { DemoNotice, EmptyState, PageHeader, tableClass as t } from "@/components/ui/misc";
import { formatDateTime, formatMoney, titleCase } from "@/lib/format";

export const metadata: Metadata = { title: "Payments" };

export default async function PortalPaymentsPage() {
  const user = await requireCustomer();
  const rows = await db.transaction.findMany({
    where: { customerId: user.customerId },
    orderBy: { createdAt: "desc" },
    include: { reservation: { select: { id: true, code: true } } },
  });
  const paid = rows.filter((r) => r.type === "PAYMENT" && r.status !== "FAILED").reduce((s, r) => s + r.amount, 0);
  const refunded = rows.filter((r) => r.type === "REFUND" && r.status === "COMPLETED").reduce((s, r) => s + r.amount, 0);

  return (
    <>
      <PageHeader title="Payments" description={`Paid ${formatMoney(paid)} · refunded ${formatMoney(refunded)}`} />
      <DemoNotice className="mb-6">All payments shown are simulated test transactions. No money has been charged to your card.</DemoNotice>
      <Card>
        {rows.length === 0 ? (
          <EmptyState icon={<Receipt className="h-6 w-6" />} title="No payments yet" />
        ) : (
          <div className={t.wrap}>
            <table className={t.table}>
              <caption className="sr-only">My payments</caption>
              <thead>
                <tr>
                  <th scope="col" className={t.th}>Date</th>
                  <th scope="col" className={t.th}>Reference</th>
                  <th scope="col" className={t.th}>Booking</th>
                  <th scope="col" className={t.th}>Method</th>
                  <th scope="col" className={`${t.th} text-right`}>Amount</th>
                  <th scope="col" className={t.th}>Status</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((tx) => (
                  <tr key={tx.id} className={t.tr}>
                    <td className={`${t.td} whitespace-nowrap`}>{formatDateTime(tx.processedAt ?? tx.createdAt)}</td>
                    <td className={`${t.td} font-mono text-xs`}>{tx.reference}</td>
                    <td className={t.td}>
                      <Link href={`/portal/reservations/${tx.reservation.id}`} className="font-mono text-xs text-primary hover:underline">
                        {tx.reservation.code}
                      </Link>
                    </td>
                    <td className={t.td}>
                      {titleCase(tx.method)}
                      {tx.cardLast4 && <span className="text-muted"> ••{tx.cardLast4}</span>}
                    </td>
                    <td className={`${t.td} text-right font-semibold`}>
                      {tx.type === "REFUND" ? "−" : ""}
                      {formatMoney(tx.amount)}
                    </td>
                    <td className={t.td}>
                      <StatusBadge status={tx.type === "REFUND" ? "REFUND" : tx.status} />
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
