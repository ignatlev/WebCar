import type { Metadata } from "next";
import Link from "next/link";
import { ClipboardList, Plus } from "lucide-react";
import { db } from "@/lib/db";
import type { Prisma } from "@/generated/prisma/client";
import { requireStaff } from "@/lib/auth/session";
import { can } from "@/lib/auth/permissions";
import { Card } from "@/components/ui/card";
import { LinkButton } from "@/components/ui/button";
import { StatusBadge } from "@/components/ui/badge";
import { EmptyState, PageHeader, Pagination, tableClass as t } from "@/components/ui/misc";
import { ListFilters } from "@/components/ui/list-filters";
import { formatDateTime, formatMoney, titleCase } from "@/lib/format";
import { hrefWith, oneOf, pageOf, str } from "@/lib/search-params";
import { RESERVATION_STATUSES } from "@/lib/validation";

export const metadata: Metadata = { title: "Reservations" };
const PAGE_SIZE = 15;

const SORTS: Record<string, Prisma.ReservationOrderByWithRelationInput> = {
  "pickup-desc": { pickupAt: "desc" },
  "pickup-asc": { pickupAt: "asc" },
  "created-desc": { createdAt: "desc" },
  "total-desc": { totalAmount: "desc" },
};

export default async function ReservationsPage({ searchParams }: PageProps<"/reservations">) {
  const user = await requireStaff("reservations:view");
  const sp = await searchParams;
  const page = pageOf(sp);
  const q = str(sp, "q");
  const status = oneOf(str(sp, "status"), RESERVATION_STATUSES);
  const when = str(sp, "when");
  const now = new Date();

  const and: Prisma.ReservationWhereInput[] = [];
  if (q) {
    and.push({
      OR: [
        { code: { contains: q.toUpperCase() } },
        { customer: { OR: [{ firstName: { contains: q } }, { lastName: { contains: q } }, { email: { contains: q.toLowerCase() } }] } },
        { vehicle: { OR: [{ brand: { contains: q } }, { model: { contains: q } }, { registrationNumber: { contains: q.toUpperCase() } }] } },
      ],
    });
  }
  if (status) and.push({ status });
  if (when === "upcoming") and.push({ pickupAt: { gte: now } });
  if (when === "past") and.push({ returnAt: { lt: now } });
  const where = and.length ? { AND: and } : {};
  const orderBy = SORTS[str(sp, "sort")] ?? (when === "upcoming" ? SORTS["pickup-asc"] : SORTS["pickup-desc"]);

  const [total, rows, counts] = await Promise.all([
    db.reservation.count({ where }),
    db.reservation.findMany({
      where,
      orderBy,
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      include: {
        customer: { select: { id: true, firstName: true, lastName: true } },
        vehicle: { select: { id: true, brand: true, model: true, registrationNumber: true } },
      },
    }),
    db.reservation.groupBy({ by: ["status"], _count: { _all: true } }),
  ]);
  const countOf = (s: string) => counts.find((c) => c.status === s)?._count._all ?? 0;

  return (
    <>
      <PageHeader
        title="Reservations"
        description="All bookings with their status, dates and price."
        actions={can(user.role, "reservations:write") && <LinkButton href="/reservations/new" icon={<Plus className="h-4 w-4" />}>New reservation</LinkButton>}
      />

      <nav aria-label="Filter by status" className="mb-4 flex gap-2 overflow-x-auto pb-1">
        {[{ value: "", label: "All" }, ...RESERVATION_STATUSES.map((s) => ({ value: s, label: titleCase(s) }))].map((s) => {
          const active = (status ?? "") === s.value;
          return (
            <Link
              key={s.value || "all"}
              href={hrefWith("/reservations", sp, { status: s.value, page: undefined })}
              aria-current={active ? "page" : undefined}
              className={`whitespace-nowrap rounded-full px-4 py-2 text-sm font-medium ${active ? "bg-primary text-white" : "bg-card text-ink hover:bg-card-muted"}`}
            >
              {s.label}
              {s.value && <span className={`ml-1.5 ${active ? "text-white/80" : "text-muted"}`}>{countOf(s.value)}</span>}
            </Link>
          );
        })}
      </nav>

      <Card>
        <ListFilters
          searchPlaceholder="Search code, customer or vehicle"
          selects={[
            { name: "when", label: "Period", allLabel: "Any time", options: [{ value: "upcoming", label: "Upcoming pickups" }, { value: "past", label: "Finished" }] },
            {
              name: "sort",
              label: "Sort",
              allLabel: "Sort: Pickup date",
              options: [
                { value: "pickup-asc", label: "Pickup: earliest first" },
                { value: "created-desc", label: "Recently created" },
                { value: "total-desc", label: "Highest total" },
              ],
            },
          ]}
        />
        {rows.length === 0 ? (
          <EmptyState icon={<ClipboardList className="h-6 w-6" />} title="No reservations found" description="Adjust the filters or create a new reservation." />
        ) : (
          <div className={t.wrap}>
            <table className={t.table}>
              <caption className="sr-only">Reservations</caption>
              <thead>
                <tr>
                  <th scope="col" className={t.th}>Code</th>
                  <th scope="col" className={t.th}>Customer</th>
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
                      <Link href={`/reservations/${r.id}`} className="font-mono text-xs font-semibold text-primary hover:underline">
                        {r.code}
                      </Link>
                    </td>
                    <td className={t.td}>
                      <Link href={`/customers/${r.customer.id}`} className="hover:text-primary">
                        {r.customer.firstName} {r.customer.lastName}
                      </Link>
                    </td>
                    <td className={t.td}>
                      <Link href={`/vehicles/${r.vehicle.id}`} className="hover:text-primary">
                        {r.vehicle.brand} {r.vehicle.model}
                      </Link>
                    </td>
                    <td className={`${t.td} whitespace-nowrap`}>{formatDateTime(r.pickupAt)}</td>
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
        <Pagination page={page} pageCount={Math.max(1, Math.ceil(total / PAGE_SIZE))} total={total} makeHref={(p) => hrefWith("/reservations", sp, { page: p })} />
      </Card>
    </>
  );
}
