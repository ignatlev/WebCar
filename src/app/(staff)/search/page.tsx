import type { Metadata } from "next";
import Link from "next/link";
import { CarFront, ClipboardList, Search, Users } from "lucide-react";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/auth/session";
import { vehicleWhere } from "@/lib/services/vehicles";
import { customerWhere } from "@/lib/services/customers";
import { Card, CardHeader } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/badge";
import { EmptyState, PageHeader } from "@/components/ui/misc";
import { inputClass } from "@/components/ui/styles";
import { buttonClass } from "@/components/ui/button";
import { formatDate, formatMoney } from "@/lib/format";
import { str } from "@/lib/search-params";

export const metadata: Metadata = { title: "Search" };

export default async function SearchPage({ searchParams }: PageProps<"/search">) {
  await requireStaff("dashboard:view");
  const q = str(await searchParams, "q").trim();

  const [vehicles, customers, reservations] = q
    ? await Promise.all([
        db.vehicle.findMany({ where: vehicleWhere({ q }), take: 8, orderBy: { brand: "asc" } }),
        db.customer.findMany({ where: customerWhere(q), take: 8, orderBy: { lastName: "asc" } }),
        db.reservation.findMany({
          where: {
            OR: [
              { code: { contains: q.toUpperCase() } },
              { customer: { OR: [{ firstName: { contains: q } }, { lastName: { contains: q } }] } },
              { vehicle: { OR: [{ brand: { contains: q } }, { model: { contains: q } }, { registrationNumber: { contains: q.toUpperCase() } }] } },
            ],
          },
          take: 8,
          orderBy: { pickupAt: "desc" },
          include: { customer: { select: { firstName: true, lastName: true } }, vehicle: { select: { brand: true, model: true } } },
        }),
      ])
    : [[], [], []];
  const count = vehicles.length + customers.length + reservations.length;

  return (
    <>
      <PageHeader title="Search" description="Find vehicles, customers and reservations in one place." />
      <form action="/search" role="search" className="mb-6 flex gap-2">
        <label htmlFor="search-page-q" className="sr-only">
          Search query
        </label>
        <input id="search-page-q" name="q" type="search" defaultValue={q} placeholder="Name, email, registration, VIN, booking code…" className={`${inputClass} h-12`} autoFocus />
        <button type="submit" className={buttonClass("primary", "lg")}>
          <Search className="h-4 w-4" aria-hidden /> Search
        </button>
      </form>

      {!q ? (
        <Card>
          <EmptyState icon={<Search className="h-6 w-6" />} title="Start typing to search" description="Tip: press Ctrl + K anywhere to jump to the search box." />
        </Card>
      ) : count === 0 ? (
        <Card>
          <EmptyState title={`No results for “${q}”`} description="Check the spelling or try a registration number or booking code." />
        </Card>
      ) : (
        <div className="grid gap-6 xl:grid-cols-3">
          <ResultCard title="Vehicles" icon={<CarFront className="h-5 w-5" />} empty={vehicles.length === 0}>
            {vehicles.map((v) => (
              <li key={v.id}>
                <Link href={`/vehicles/${v.id}`} className="flex items-center justify-between gap-2 rounded-xl px-3 py-2.5 hover:bg-card-muted">
                  <span className="min-w-0">
                    <span className="block truncate font-medium">
                      {v.brand} {v.model}
                    </span>
                    <span className="block text-xs text-muted">
                      {v.registrationNumber} · {formatMoney(v.dailyRate)}/day
                    </span>
                  </span>
                  <StatusBadge status={v.status} />
                </Link>
              </li>
            ))}
          </ResultCard>
          <ResultCard title="Customers" icon={<Users className="h-5 w-5" />} empty={customers.length === 0}>
            {customers.map((c) => (
              <li key={c.id}>
                <Link href={`/customers/${c.id}`} className="flex items-center justify-between gap-2 rounded-xl px-3 py-2.5 hover:bg-card-muted">
                  <span className="min-w-0">
                    <span className="block truncate font-medium">
                      {c.firstName} {c.lastName}
                    </span>
                    <span className="block truncate text-xs text-muted">{c.email}</span>
                  </span>
                  <StatusBadge status={c.status} />
                </Link>
              </li>
            ))}
          </ResultCard>
          <ResultCard title="Reservations" icon={<ClipboardList className="h-5 w-5" />} empty={reservations.length === 0}>
            {reservations.map((r) => (
              <li key={r.id}>
                <Link href={`/reservations/${r.id}`} className="flex items-center justify-between gap-2 rounded-xl px-3 py-2.5 hover:bg-card-muted">
                  <span className="min-w-0">
                    <span className="block truncate font-mono text-sm font-medium">{r.code}</span>
                    <span className="block truncate text-xs text-muted">
                      {r.customer.firstName} {r.customer.lastName} · {r.vehicle.brand} {r.vehicle.model} · {formatDate(r.pickupAt)}
                    </span>
                  </span>
                  <StatusBadge status={r.status} />
                </Link>
              </li>
            ))}
          </ResultCard>
        </div>
      )}
    </>
  );
}

function ResultCard({ title, icon, empty, children }: { title: string; icon: React.ReactNode; empty: boolean; children: React.ReactNode }) {
  return (
    <Card>
      <CardHeader title={<span className="flex items-center gap-2">{icon}{title}</span>} />
      {empty ? <p className="px-6 py-5 text-sm text-muted">No matches</p> : <ul className="p-3">{children}</ul>}
    </Card>
  );
}
