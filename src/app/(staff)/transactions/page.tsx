import type { Metadata } from "next";
import Link from "next/link";
import { ArrowDownLeft, ArrowUpRight, Download, Receipt, Wallet } from "lucide-react";
import { db } from "@/lib/db";
import type { Prisma } from "@/generated/prisma/client";
import { requireStaff } from "@/lib/auth/session";
import { can } from "@/lib/auth/permissions";
import { pendingPayments } from "@/lib/services/dashboard";
import { Card } from "@/components/ui/card";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { buttonClass } from "@/components/ui/button";
import { DemoNotice, EmptyState, PageHeader, Pagination, StatCard, tableClass as t } from "@/components/ui/misc";
import { ListFilters } from "@/components/ui/list-filters";
import { formatDateTime, formatMoney, titleCase } from "@/lib/format";
import { hrefWith, oneOf, pageOf, str } from "@/lib/search-params";
import { RefundButton } from "./refund-button";

export const metadata: Metadata = { title: "Transactions" };
const PAGE_SIZE = 15;
const TYPES = ["PAYMENT", "REFUND"] as const;
const STATUSES = ["PENDING", "COMPLETED", "FAILED", "REFUNDED"] as const;
const METHODS = ["CARD", "CASH", "BANK_TRANSFER"] as const;
const SORTS: Record<string, Prisma.TransactionOrderByWithRelationInput> = {
  newest: { createdAt: "desc" },
  oldest: { createdAt: "asc" },
  "amount-desc": { amount: "desc" },
  "amount-asc": { amount: "asc" },
};

export default async function TransactionsPage({ searchParams }: PageProps<"/transactions">) {
  const user = await requireStaff("transactions:view");
  const sp = await searchParams;
  const page = pageOf(sp);
  const q = str(sp, "q");
  const and: Prisma.TransactionWhereInput[] = [];
  if (q) {
    and.push({
      OR: [
        { reference: { contains: q.toUpperCase() } },
        { reservation: { code: { contains: q.toUpperCase() } } },
        { customer: { OR: [{ firstName: { contains: q } }, { lastName: { contains: q } }] } },
      ],
    });
  }
  const type = oneOf(str(sp, "type"), TYPES);
  const status = oneOf(str(sp, "status"), STATUSES);
  const method = oneOf(str(sp, "method"), METHODS);
  if (type) and.push({ type });
  if (status) and.push({ status });
  if (method) and.push({ method });
  const where = and.length ? { AND: and } : {};

  const monthStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
  const [total, rows, received, refunded, monthPayments, monthRefunds, outstanding] = await Promise.all([
    db.transaction.count({ where }),
    db.transaction.findMany({
      where,
      orderBy: SORTS[str(sp, "sort")] ?? SORTS.newest,
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      include: { customer: { select: { id: true, firstName: true, lastName: true } }, reservation: { select: { id: true, code: true } } },
    }),
    db.transaction.aggregate({ where: { type: "PAYMENT", status: { in: ["COMPLETED", "REFUNDED"] } }, _sum: { amount: true } }),
    db.transaction.aggregate({ where: { type: "REFUND", status: "COMPLETED" }, _sum: { amount: true } }),
    db.transaction.aggregate({ where: { type: "PAYMENT", status: { in: ["COMPLETED", "REFUNDED"] }, processedAt: { gte: monthStart } }, _sum: { amount: true } }),
    db.transaction.aggregate({ where: { type: "REFUND", status: "COMPLETED", processedAt: { gte: monthStart } }, _sum: { amount: true } }),
    pendingPayments(),
  ]);
  const canRefund = can(user.role, "transactions:refund");

  return (
    <>
      <PageHeader
        title="Transactions"
        description="Payment and refund history with financial summaries."
        actions={
          <a href="/api/export/transactions" className={buttonClass("outline")} download>
            <Download className="h-4 w-4" aria-hidden /> Export CSV
          </a>
        }
      />
      <DemoNotice className="mb-6">
        <strong>Simulated payments.</strong> WebCar is not connected to a payment provider. Every transaction below was recorded by the simulated checkout workflow; no real money has
        been charged or refunded. Only the last four card digits are ever stored.
      </DemoNotice>
      <div className="mb-6 grid grid-cols-2 gap-4 xl:grid-cols-4">
        <StatCard label="Payments received" value={formatMoney(received._sum.amount ?? 0)} icon={<ArrowDownLeft className="h-5 w-5" />} tone="green" />
        <StatCard label="Refunded" value={formatMoney(refunded._sum.amount ?? 0)} icon={<ArrowUpRight className="h-5 w-5" />} tone="amber" />
        <StatCard label="Net this month" value={formatMoney((monthPayments._sum.amount ?? 0) - (monthRefunds._sum.amount ?? 0))} icon={<Wallet className="h-5 w-5" />} />
        <StatCard label="Outstanding balances" value={formatMoney(outstanding.amount)} icon={<Receipt className="h-5 w-5" />} tone="red" hint={`${outstanding.count} reservations`} />
      </div>
      <Card>
        <ListFilters
          searchPlaceholder="Search reference, booking code or customer"
          selects={[
            { name: "type", label: "Types", options: TYPES.map((v) => ({ value: v, label: titleCase(v) })) },
            { name: "status", label: "Statuses", options: STATUSES.map((v) => ({ value: v, label: titleCase(v) })) },
            { name: "method", label: "Methods", options: METHODS.map((v) => ({ value: v, label: titleCase(v) })) },
            { name: "sort", label: "Sort", allLabel: "Sort: Newest", options: [{ value: "oldest", label: "Oldest first" }, { value: "amount-desc", label: "Amount: high to low" }, { value: "amount-asc", label: "Amount: low to high" }] },
          ]}
        />
        {rows.length === 0 ? (
          <EmptyState icon={<Receipt className="h-6 w-6" />} title="No transactions found" />
        ) : (
          <div className={t.wrap}>
            <table className={t.table}>
              <caption className="sr-only">Transactions</caption>
              <thead>
                <tr>
                  <th scope="col" className={t.th}>Reference</th>
                  <th scope="col" className={t.th}>Reservation</th>
                  <th scope="col" className={t.th}>Customer</th>
                  <th scope="col" className={t.th}>Method</th>
                  <th scope="col" className={t.th}>Date</th>
                  <th scope="col" className={`${t.th} text-right`}>Amount</th>
                  <th scope="col" className={t.th}>Status</th>
                  {canRefund && <th scope="col" className={t.th}><span className="sr-only">Actions</span></th>}
                </tr>
              </thead>
              <tbody>
                {rows.map((tx) => (
                  <tr key={tx.id} className={t.tr}>
                    <td className={`${t.td} font-mono text-xs`}>
                      {tx.reference}
                      {tx.isSimulated && <Badge tone="gray" className="ml-2">Simulated</Badge>}
                    </td>
                    <td className={t.td}>
                      <Link href={`/reservations/${tx.reservation.id}`} className="font-mono text-xs text-primary hover:underline">
                        {tx.reservation.code}
                      </Link>
                    </td>
                    <td className={t.td}>
                      <Link href={`/customers/${tx.customer.id}`} className="hover:text-primary">
                        {tx.customer.firstName} {tx.customer.lastName}
                      </Link>
                    </td>
                    <td className={t.td}>
                      {titleCase(tx.method)}
                      {tx.cardLast4 && <span className="text-muted"> ••{tx.cardLast4}</span>}
                    </td>
                    <td className={`${t.td} whitespace-nowrap`}>{formatDateTime(tx.processedAt ?? tx.createdAt)}</td>
                    <td className={`${t.td} text-right font-semibold ${tx.type === "REFUND" ? "text-muted" : ""}`}>
                      {tx.type === "REFUND" ? "−" : ""}
                      {formatMoney(tx.amount)}
                    </td>
                    <td className={t.td}>
                      <StatusBadge status={tx.type === "REFUND" ? "REFUND" : tx.status} />
                    </td>
                    {canRefund && <td className={t.td}>{tx.type === "PAYMENT" && tx.status === "COMPLETED" && <RefundButton id={tx.id} reference={tx.reference} amount={tx.amount} />}</td>}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <Pagination page={page} pageCount={Math.max(1, Math.ceil(total / PAGE_SIZE))} total={total} makeHref={(p) => hrefWith("/transactions", sp, { page: p })} />
      </Card>
    </>
  );
}
