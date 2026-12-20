import type { Metadata } from "next";
import Link from "next/link";
import { CalendarPlus, CarFront, ClipboardList, KeyRound, Wallet } from "lucide-react";
import { db } from "@/lib/db";
import { requireCustomer } from "@/lib/auth/session";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { LinkButton } from "@/components/ui/button";
import { StatusBadge } from "@/components/ui/badge";
import { EmptyState, PageHeader, StatCard } from "@/components/ui/misc";
import { VehiclePhoto } from "@/components/vehicles/vehicle-photo";
import { formatDateTime, formatMoney } from "@/lib/format";

export const metadata: Metadata = { title: "My dashboard" };

export default async function PortalHome() {
  const user = await requireCustomer();
  const reservations = await db.reservation.findMany({
    where: { customerId: user.customerId },
    orderBy: { pickupAt: "desc" },
    include: {
      vehicle: { select: { brand: true, model: true, imageUrl: true } },
      pickupLocation: { select: { name: true } },
      transactions: { where: { status: { in: ["COMPLETED", "REFUNDED"] } }, select: { type: true, amount: true } },
    },
  });
  const now = new Date();
  const active = reservations.find((r) => r.status === "ACTIVE");
  const upcoming = reservations.filter((r) => ["PENDING", "CONFIRMED"].includes(r.status) && r.returnAt > now).reverse();
  const completed = reservations.filter((r) => r.status === "COMPLETED");
  const owed = reservations
    .filter((r) => r.status !== "CANCELLED")
    .reduce((s, r) => s + Math.max(0, r.totalAmount - r.transactions.reduce((p, t) => p + (t.type === "PAYMENT" ? t.amount : -t.amount), 0)), 0);
  const next = active ?? upcoming[0];

  return (
    <>
      <PageHeader title={`Welcome back, ${user.name.split(" ")[0]}`} description="Your bookings, rentals and payments." actions={<LinkButton href="/cars" icon={<CalendarPlus className="h-4 w-4" />}>Book a car</LinkButton>} />
      <div className="mb-6 grid grid-cols-2 gap-4 xl:grid-cols-4">
        <StatCard label="Upcoming bookings" value={upcoming.length} icon={<ClipboardList className="h-5 w-5" />} />
        <StatCard label="Active rental" value={active ? 1 : 0} icon={<KeyRound className="h-5 w-5" />} tone="blue" />
        <StatCard label="Completed rentals" value={completed.length} icon={<CarFront className="h-5 w-5" />} tone="green" />
        <StatCard label="Balance due" value={formatMoney(owed)} icon={<Wallet className="h-5 w-5" />} tone={owed > 0 ? "amber" : "green"} />
      </div>

      {next ? (
        <Card className="mb-6 overflow-hidden">
          <div className="grid md:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
            <div className="relative aspect-[16/10] bg-card-muted md:aspect-auto">
              {next.vehicle.imageUrl && <VehiclePhoto src={next.vehicle.imageUrl} alt={`${next.vehicle.brand} ${next.vehicle.model}`} fill sizes="(max-width: 768px) 100vw, 40vw" className="object-cover" />}
            </div>
            <CardBody>
              <p className="text-xs font-semibold uppercase tracking-wide text-primary">{active ? "Current rental" : "Next booking"}</p>
              <h2 className="mt-1 text-2xl font-bold">
                {next.vehicle.brand} {next.vehicle.model}
              </h2>
              <div className="mt-2 flex gap-2">
                <StatusBadge status={next.status} />
              </div>
              <dl className="mt-4 grid grid-cols-2 gap-4 text-sm">
                <div>
                  <dt className="text-muted">Pickup</dt>
                  <dd className="font-medium">{formatDateTime(next.pickupAt)}</dd>
                  <dd className="text-muted">{next.pickupLocation.name}</dd>
                </div>
                <div>
                  <dt className="text-muted">Return</dt>
                  <dd className="font-medium">{formatDateTime(next.returnAt)}</dd>
                </div>
              </dl>
              <LinkButton href={`/portal/reservations/${next.id}`} variant="secondary" className="mt-5">
                View booking
              </LinkButton>
            </CardBody>
          </div>
        </Card>
      ) : (
        <Card className="mb-6">
          <EmptyState icon={<CarFront className="h-6 w-6" />} title="No upcoming trips" description="Browse our fleet and book your next car in minutes." action={<LinkButton href="/cars">Browse cars</LinkButton>} />
        </Card>
      )}

      <Card>
        <CardHeader title="Recent bookings" action={<LinkButton href="/portal/reservations" variant="ghost" size="sm">View all</LinkButton>} />
        <CardBody className="pt-3">
          {reservations.length === 0 ? (
            <p className="text-sm text-muted">You have no bookings yet.</p>
          ) : (
            <ul className="divide-y divide-line">
              {reservations.slice(0, 5).map((r) => (
                <li key={r.id}>
                  <Link href={`/portal/reservations/${r.id}`} className="flex items-center justify-between gap-3 py-3 hover:text-primary">
                    <span className="min-w-0">
                      <span className="block truncate font-semibold">
                        {r.vehicle.brand} {r.vehicle.model}
                      </span>
                      <span className="block text-xs text-muted">
                        {r.code} · {formatDateTime(r.pickupAt)}
                      </span>
                    </span>
                    <span className="flex items-center gap-3">
                      <span className="hidden text-sm font-semibold sm:inline">{formatMoney(r.totalAmount)}</span>
                      <StatusBadge status={r.status} />
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </CardBody>
      </Card>
    </>
  );
}
