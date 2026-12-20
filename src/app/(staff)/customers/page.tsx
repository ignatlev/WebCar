import type { Metadata } from "next";
import Link from "next/link";
import { Plus, Users } from "lucide-react";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/auth/session";
import { can } from "@/lib/auth/permissions";
import { customerWhere, spendByCustomer } from "@/lib/services/customers";
import { Card } from "@/components/ui/card";
import { LinkButton } from "@/components/ui/button";
import { StatusBadge } from "@/components/ui/badge";
import { EmptyState, PageHeader, Pagination, tableClass as t } from "@/components/ui/misc";
import { ListFilters } from "@/components/ui/list-filters";
import { formatDate, formatMoney } from "@/lib/format";
import { Avatar } from "@/components/customers/avatar";
import { hrefWith, oneOf, pageOf, str } from "@/lib/search-params";

export const metadata: Metadata = { title: "Customers" };
const PAGE_SIZE = 12;
const STATUSES = ["ACTIVE", "INACTIVE", "BLOCKED"] as const;

export default async function CustomersPage({ searchParams }: PageProps<"/customers">) {
  const user = await requireStaff("customers:view");
  const sp = await searchParams;
  const page = pageOf(sp);
  const where = customerWhere(str(sp, "q") || undefined, oneOf(str(sp, "status"), STATUSES));
  const sort = str(sp, "sort");
  const orderBy =
    sort === "newest" ? [{ createdAt: "desc" as const }] : sort === "oldest" ? [{ createdAt: "asc" as const }] : [{ lastName: "asc" as const }, { firstName: "asc" as const }];

  const [total, customers] = await Promise.all([
    db.customer.count({ where }),
    db.customer.findMany({
      where,
      orderBy,
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      include: { _count: { select: { reservations: { where: { status: { not: "CANCELLED" } } } } } },
    }),
  ]);
  const spend = await spendByCustomer(customers.map((c) => c.id));

  return (
    <>
      <PageHeader
        title="Customers"
        description="Customer profiles, licence details and rental history."
        actions={can(user.role, "customers:write") && <LinkButton href="/customers/new" icon={<Plus className="h-4 w-4" />}>Add customer</LinkButton>}
      />
      <Card>
        <ListFilters
          searchPlaceholder="Search name, email or phone"
          selects={[
            { name: "status", label: "Statuses", options: STATUSES.map((s) => ({ value: s, label: s[0] + s.slice(1).toLowerCase() })) },
            { name: "sort", label: "Sort", allLabel: "Sort: Name A–Z", options: [{ value: "newest", label: "Newest first" }, { value: "oldest", label: "Oldest first" }] },
          ]}
        />
        {customers.length === 0 ? (
          <EmptyState icon={<Users className="h-6 w-6" />} title="No customers found" description="Try another search or add a new customer." />
        ) : (
          <div className={t.wrap}>
            <table className={t.table}>
              <caption className="sr-only">Customers</caption>
              <thead>
                <tr>
                  <th scope="col" className={t.th}>Customer</th>
                  <th scope="col" className={t.th}>Phone</th>
                  <th scope="col" className={t.th}>City</th>
                  <th scope="col" className={t.th}>Registered</th>
                  <th scope="col" className={`${t.th} text-right`}>Rentals</th>
                  <th scope="col" className={`${t.th} text-right`}>Total spent</th>
                  <th scope="col" className={t.th}>Status</th>
                </tr>
              </thead>
              <tbody>
                {customers.map((c) => (
                  <tr key={c.id} className={t.tr}>
                    <td className={t.td}>
                      <Link href={`/customers/${c.id}`} className="flex items-center gap-3 hover:text-primary">
                        <Avatar first={c.firstName} last={c.lastName} />
                        <span className="min-w-0">
                          <span className="block font-semibold">
                            {c.firstName} {c.lastName}
                          </span>
                          <span className="block truncate text-xs text-muted">{c.email}</span>
                        </span>
                      </Link>
                    </td>
                    <td className={t.td}>{c.phone}</td>
                    <td className={t.td}>{c.city || "—"}</td>
                    <td className={t.td}>{formatDate(c.createdAt)}</td>
                    <td className={`${t.td} text-right`}>{c._count.reservations}</td>
                    <td className={`${t.td} text-right font-semibold`}>{formatMoney(spend.get(c.id) ?? 0)}</td>
                    <td className={t.td}>
                      <StatusBadge status={c.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <Pagination page={page} pageCount={Math.max(1, Math.ceil(total / PAGE_SIZE))} total={total} makeHref={(p) => hrefWith("/customers", sp, { page: p })} />
      </Card>
    </>
  );
}
