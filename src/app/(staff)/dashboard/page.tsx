import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { CalendarClock, CarFront, CircleDollarSign, ClipboardList, KeyRound, Wallet, Info, MapPin, Clock } from "lucide-react";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/auth/session";
import { can } from "@/lib/auth/permissions";
import { getDashboardStats, popularVehicles, revenueSeries } from "@/lib/services/dashboard";
import { listVehicles, vehicleFilterOptions, VEHICLE_SORTS } from "@/lib/services/vehicles";
import { refreshFleetStatuses } from "@/lib/services/reservations";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { EmptyState, PageHeader, StatCard } from "@/components/ui/misc";
import { StatusBadge } from "@/components/ui/badge";
import { LinkButton } from "@/components/ui/button";
import { VehicleCard } from "@/components/vehicles/vehicle-card";
import { BarSeriesChart } from "@/components/charts/bar-series-chart";
import { formatDate, formatDateTime, formatMoney, formatRelative, titleCase } from "@/lib/format";
import { AvailabilityFilter } from "./availability-filter";
import { ExportMenu } from "./export-menu";
import { CarsFilter } from "./cars-filter";

export const metadata: Metadata = { title: "Dashboard" };

function first(v: string | string[] | undefined) {
  return Array.isArray(v) ? v[0] : v;
}

export default async function DashboardPage({ searchParams }: PageProps<"/dashboard">) {
  const user = await requireStaff("dashboard:view");
  const sp = await searchParams;
  await refreshFleetStatuses();

  const from = first(sp.from);
  const to = first(sp.to);
  const checking = first(sp.check) === "1" && from && to;
  const availableFrom = checking ? new Date(`${from}T${first(sp.fromTime) ?? "10:00"}`) : undefined;
  const availableTo = checking ? new Date(`${to}T${first(sp.toTime) ?? "17:00"}`) : undefined;
  const category = first(sp.category) ?? "";
  const sort = first(sp.sort) ?? "price-asc";

  const canSeeMoney = can(user.role, "transactions:view");
  const [stats, options, cars, activity, activeRental, upcoming, recentTx, revenue, popular] = await Promise.all([
    getDashboardStats(),
    vehicleFilterOptions(),
    listVehicles(
      {
        locationId: first(sp.location) || undefined,
        category: category || undefined,
        sort,
        ...(checking ? { availableFrom, availableTo } : { status: "AVAILABLE" }),
      },
      1,
      6,
    ),
    db.activityLog.findMany({ orderBy: { createdAt: "desc" }, take: 6, include: { user: { select: { name: true } } } }),
    db.reservation.findFirst({
      where: { status: "ACTIVE" },
      orderBy: { actualPickupAt: "desc" },
      include: { vehicle: true, customer: true, pickupLocation: true, returnLocation: true },
    }),
    db.reservation.findMany({
      where: { status: { in: ["PENDING", "CONFIRMED"] }, pickupAt: { gte: new Date() } },
      orderBy: { pickupAt: "asc" },
      take: 5,
      include: { vehicle: { select: { brand: true, model: true } }, customer: { select: { firstName: true, lastName: true } } },
    }),
    canSeeMoney
      ? db.transaction.findMany({ orderBy: { createdAt: "desc" }, take: 5, include: { customer: { select: { firstName: true, lastName: true } } } })
      : Promise.resolve([]),
    canSeeMoney ? revenueSeries(14) : Promise.resolve([]),
    popularVehicles(5),
  ]);

  const exportTypes = ["vehicles", "reservations", "customers", ...(canSeeMoney ? ["transactions"] : [])];
  const statusOrder = ["AVAILABLE", "RESERVED", "RENTED", "MAINTENANCE", "UNAVAILABLE"];

  return (
    <>
      {first(sp.denied) && (
        <p role="alert" className="mb-4 rounded-2xl bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:bg-amber-500/10 dark:text-amber-200">
          Your role ({titleCase(user.role)}) does not have access to that page.
        </p>
      )}
      <PageHeader title="Dashboard" description="Get your latest update for the last 7 days" actions={<ExportMenu allowed={exportTypes} />} />

      <div className="mb-6 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3 2xl:grid-cols-6">
        <StatCard label="Total Vehicles" value={stats.totalVehicles} icon={<CarFront className="h-5 w-5" />} />
        <StatCard label="Available" value={stats.available} icon={<CarFront className="h-5 w-5" />} tone="green" hint="Ready to rent now" />
        <StatCard label="Currently Rented" value={stats.rented} icon={<KeyRound className="h-5 w-5" />} tone="blue" />
        <StatCard label="Reservations" value={stats.totalReservations} icon={<ClipboardList className="h-5 w-5" />} hint={`${stats.weekReservations} new this week`} />
        <StatCard label="Total Revenue" value={canSeeMoney ? formatMoney(stats.revenue) : "—"} icon={<CircleDollarSign className="h-5 w-5" />} tone="green" hint={canSeeMoney ? `${formatMoney(stats.weekRevenue)} this week` : "Managers only"} />
        <StatCard label="Pending Payments" value={formatMoney(stats.pendingPayments.amount)} icon={<Wallet className="h-5 w-5" />} tone="amber" hint={`${stats.pendingPayments.count} bookings`} />
      </div>

      <AvailabilityFilter locations={options.locations} />

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.75fr)_minmax(0,1fr)]">
        <Card id="available-cars" className="scroll-mt-24">
          <CardHeader
            title="Available Cars"
            description={
              checking
                ? `Free from ${formatDateTime(availableFrom!)} to ${formatDateTime(availableTo!)} · ${cars.total} match${cars.total === 1 ? "" : "es"}`
                : `${cars.total} vehicle${cars.total === 1 ? "" : "s"} ready to rent now`
            }
            action={<CarsFilter category={category} sort={sort} sorts={Object.entries(VEHICLE_SORTS).map(([k, v]) => ({ value: k, label: v.label }))} />}
          />
          <CardBody>
            {cars.items.length === 0 ? (
              <EmptyState title="No cars available" description="Try different dates, another branch or a different category." />
            ) : (
              <div className="grid gap-4 sm:grid-cols-2">
                {cars.items.map((v) => (
                  <VehicleCard key={v.id} v={v} href={`/vehicles/${v.id}`} showStatus={!checking} />
                ))}
              </div>
            )}
            {cars.total > cars.items.length && (
              <div className="mt-5 text-center">
                <LinkButton href="/vehicles" variant="secondary">
                  View all vehicles
                </LinkButton>
              </div>
            )}
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Recent Activity" action={<Info className="h-5 w-5 text-muted" aria-label="Live feed of actions recorded in WebCar" />} />
          <CardBody className="space-y-4">
            {activeRental && (
              <Link href={`/reservations/${activeRental.id}`} className="block rounded-2xl border border-line bg-card-muted p-4 transition-colors hover:border-primary">
                <div className="flex gap-3">
                  {activeRental.vehicle.imageUrl && (
                    <Image src={activeRental.vehicle.imageUrl} alt="" width={112} height={72} className="h-[72px] w-28 shrink-0 rounded-xl object-cover" />
                  )}
                  <div className="min-w-0">
                    <p className="truncate font-semibold">
                      {activeRental.vehicle.brand} {activeRental.vehicle.model}
                    </p>
                    <p className="mt-1 flex items-center gap-1 text-xs text-muted">
                      <Clock className="h-3.5 w-3.5" aria-hidden /> {activeRental.days} day rental going
                    </p>
                    <p className="mt-0.5 flex items-center gap-1 truncate text-xs text-muted">
                      <MapPin className="h-3.5 w-3.5" aria-hidden /> {activeRental.pickupLocation.name}
                    </p>
                    <p className="mt-1 text-sm font-bold text-primary">{formatMoney(activeRental.totalAmount)}</p>
                  </div>
                </div>
                <div className="mt-4 border-t border-line pt-3">
                  <p className="text-xs text-muted">Customer</p>
                  <p className="font-semibold">
                    {activeRental.customer.firstName} {activeRental.customer.lastName}
                  </p>
                  <ol className="mt-3 grid grid-cols-2 gap-3 text-xs">
                    <li>
                      <span className="block text-muted">Start point</span>
                      <span className="font-medium">{activeRental.pickupLocation.name}</span>
                      <span className="block text-muted">{formatDateTime(activeRental.pickupAt)}</span>
                    </li>
                    <li>
                      <span className="block text-muted">Finish point</span>
                      <span className="font-medium">{activeRental.returnLocation.name}</span>
                      <span className="block text-muted">{formatDateTime(activeRental.returnAt)}</span>
                    </li>
                  </ol>
                </div>
              </Link>
            )}
            {activity.length === 0 ? (
              <EmptyState title="No activity yet" />
            ) : (
              <ul className="space-y-3">
                {activity.map((a) => (
                  <li key={a.id} className="flex gap-3">
                    <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-primary" aria-hidden />
                    <div className="min-w-0">
                      <p className="text-sm text-ink">{a.message}</p>
                      <p className="text-xs text-muted">
                        {formatRelative(a.createdAt)}
                        {a.user ? ` · ${a.user.name}` : ""}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CardBody>
        </Card>
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,1.75fr)_minmax(0,1fr)]">
        <Card>
          <CardHeader title="Revenue Overview" description="Net simulated payments received per day, last 14 days" />
          <CardBody>
            {canSeeMoney ? (
              <BarSeriesChart
                data={revenue.map((r) => ({ label: formatDate(r.date, { year: undefined }), value: r.amount }))}
                valueLabel="Revenue"
                format="money"
              />
            ) : (
              <EmptyState title="Financial data is restricted" description="Revenue figures are visible to managers and administrators." />
            )}
          </CardBody>
        </Card>
        <Card>
          <CardHeader title="Vehicle Availability" description="Current fleet status" />
          <CardBody>
            <ul className="space-y-4">
              {statusOrder.map((s) => {
                const count = stats.byStatus[s] ?? 0;
                const pct = stats.totalVehicles ? Math.round((count / stats.totalVehicles) * 100) : 0;
                return (
                  <li key={s}>
                    <div className="mb-1.5 flex items-center justify-between text-sm">
                      <Link href={`/vehicles?status=${s}`} className="hover:underline">
                        <StatusBadge status={s} />
                      </Link>
                      <span className="font-semibold">
                        {count} <span className="font-normal text-muted">({pct}%)</span>
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-card-muted" aria-hidden>
                      <div className="h-2 rounded-full bg-primary" style={{ width: `${pct}%` }} />
                    </div>
                  </li>
                );
              })}
            </ul>
          </CardBody>
        </Card>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2 2xl:grid-cols-3">
        <Card>
          <CardHeader title="Upcoming Reservations" action={<LinkButton href="/reservations" variant="ghost" size="sm">View all</LinkButton>} />
          <CardBody className="pt-3">
            {upcoming.length === 0 ? (
              <EmptyState title="No upcoming pickups" icon={<CalendarClock className="h-6 w-6" />} />
            ) : (
              <ul className="divide-y divide-line">
                {upcoming.map((r) => (
                  <li key={r.id}>
                    <Link href={`/reservations/${r.id}`} className="flex items-center justify-between gap-3 py-3 hover:text-primary">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold">
                          {r.vehicle.brand} {r.vehicle.model}
                        </p>
                        <p className="truncate text-xs text-muted">
                          {r.customer.firstName} {r.customer.lastName} · {formatDateTime(r.pickupAt)}
                        </p>
                      </div>
                      <StatusBadge status={r.status} />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </CardBody>
        </Card>

        {canSeeMoney && (
          <Card>
            <CardHeader title="Recent Transactions" description="Simulated payments" action={<LinkButton href="/transactions" variant="ghost" size="sm">View all</LinkButton>} />
            <CardBody className="pt-3">
              <ul className="divide-y divide-line">
                {recentTx.map((t) => (
                  <li key={t.id} className="flex items-center justify-between gap-3 py-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold">
                        {t.customer.firstName} {t.customer.lastName}
                      </p>
                      <p className="truncate text-xs text-muted">
                        {t.reference} · {titleCase(t.method)}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className={`text-sm font-bold ${t.type === "REFUND" ? "text-muted" : "text-ink"}`}>
                        {t.type === "REFUND" ? "−" : ""}
                        {formatMoney(t.amount)}
                      </p>
                      <StatusBadge status={t.type === "REFUND" ? "REFUND" : t.status} />
                    </div>
                  </li>
                ))}
              </ul>
            </CardBody>
          </Card>
        )}

        <Card>
          <CardHeader title="Popular Vehicles" description="Most booked, all time" />
          <CardBody className="pt-3">
            <ol className="divide-y divide-line">
              {popular.map((p, i) => (
                <li key={p.vehicle.id}>
                  <Link href={`/vehicles/${p.vehicle.id}`} className="flex items-center gap-3 py-3 hover:text-primary">
                    <span className="w-5 text-sm font-bold text-muted">{i + 1}</span>
                    {p.vehicle.imageUrl && <Image src={p.vehicle.imageUrl} alt="" width={56} height={40} className="h-10 w-14 rounded-lg object-cover" />}
                    <span className="min-w-0 flex-1 truncate text-sm font-semibold">
                      {p.vehicle.brand} {p.vehicle.model}
                    </span>
                    <span className="text-sm text-muted">{p.rentals} rentals</span>
                  </Link>
                </li>
              ))}
            </ol>
          </CardBody>
        </Card>
      </div>
    </>
  );
}
