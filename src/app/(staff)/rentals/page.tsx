import type { Metadata } from "next";
import Link from "next/link";
import { AlertTriangle, KeyRound } from "lucide-react";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/auth/session";
import { can } from "@/lib/auth/permissions";
import { paymentStatus, refreshFleetStatuses } from "@/lib/services/reservations";
import { Card } from "@/components/ui/card";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { EmptyState, PageHeader, StatCard } from "@/components/ui/misc";
import { VehiclePhoto } from "@/components/vehicles/vehicle-photo";
import { ReservationActions } from "@/components/reservations/reservation-actions";
import { canHandOver } from "@/lib/pricing";
import { formatDateTime, formatMoney } from "@/lib/format";

export const metadata: Metadata = { title: "Active Rentals" };

export default async function ActiveRentalsPage() {
  const user = await requireStaff("rentals:manage");
  await refreshFleetStatuses();
  const now = new Date();
  const in24h = new Date(now.getTime() + 24 * 60 * 60 * 1000);

  const [rentals, locations] = await Promise.all([
    db.reservation.findMany({
      where: { OR: [{ status: "ACTIVE" }, { status: "CONFIRMED", pickupAt: { lte: in24h } }] },
      orderBy: [{ status: "asc" }, { returnAt: "asc" }],
      include: {
        vehicle: true,
        customer: { select: { id: true, firstName: true, lastName: true, phone: true } },
        pickupLocation: { select: { name: true } },
        returnLocation: { select: { name: true } },
        charges: true,
        transactions: { where: { status: { in: ["COMPLETED", "REFUNDED"] } }, select: { type: true, amount: true } },
      },
    }),
    db.location.findMany({ where: { isActive: true }, select: { id: true, name: true }, orderBy: { name: "asc" } }),
  ]);

  const active = rentals.filter((r) => r.status === "ACTIVE");
  const overdue = active.filter((r) => r.returnAt < now);
  const dueToday = active.filter((r) => r.returnAt >= now && r.returnAt <= in24h);
  const handovers = rentals.filter((r) => r.status === "CONFIRMED");

  return (
    <>
      <PageHeader title="Active Rentals" description="Vehicles currently on rent and handovers due in the next 24 hours." />
      <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="On rent" value={active.length} icon={<KeyRound className="h-5 w-5" />} />
        <StatCard label="Due back in 24h" value={dueToday.length} icon={<KeyRound className="h-5 w-5" />} tone="blue" />
        <StatCard label="Overdue" value={overdue.length} icon={<AlertTriangle className="h-5 w-5" />} tone="red" />
        <StatCard label="Handovers due" value={handovers.length} icon={<KeyRound className="h-5 w-5" />} tone="green" />
      </div>

      {rentals.length === 0 ? (
        <Card>
          <EmptyState icon={<KeyRound className="h-6 w-6" />} title="No active rentals" description="Rentals appear here once a vehicle is handed over." />
        </Card>
      ) : (
        <ul className="space-y-4">
          {rentals.map((r) => {
            const paid = r.transactions.reduce((s, t) => s + (t.type === "PAYMENT" ? t.amount : -t.amount), 0);
            const balance = r.totalAmount - paid;
            const isOverdue = r.status === "ACTIVE" && r.returnAt < now;
            const elapsedDays = r.actualPickupAt ? Math.max(0, Math.floor((now.getTime() - r.actualPickupAt.getTime()) / 86400000)) : 0;
            return (
              <li key={r.id}>
                <Card className={isOverdue ? "border-red-300 dark:border-red-500/40" : ""}>
                  <div className="grid gap-5 p-5 md:grid-cols-[10rem_minmax(0,1fr)] xl:grid-cols-[10rem_minmax(0,1.4fr)_minmax(0,1fr)] md:items-center">
                    <div className="relative aspect-[16/10] overflow-hidden rounded-2xl bg-card-muted md:aspect-[4/3]">
                      {r.vehicle.imageUrl && <VehiclePhoto src={r.vehicle.imageUrl} alt="" fill sizes="160px" className="object-cover" />}
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <Link href={`/reservations/${r.id}`} className="text-lg font-bold hover:text-primary">
                          {r.vehicle.brand} {r.vehicle.model}
                        </Link>
                        <StatusBadge status={r.status === "CONFIRMED" ? "CONFIRMED" : r.status} />
                        {isOverdue && <Badge tone="red">Overdue</Badge>}
                        <StatusBadge status={paymentStatus(r.totalAmount, paid)} />
                      </div>
                      <p className="mt-1 text-sm text-muted">
                        <Link href={`/customers/${r.customer.id}`} className="font-medium text-ink hover:text-primary">
                          {r.customer.firstName} {r.customer.lastName}
                        </Link>{" "}
                        · {r.customer.phone} · <span className="font-mono">{r.code}</span>
                      </p>
                      <dl className="mt-3 grid grid-cols-2 gap-3 text-sm 2xl:grid-cols-4">
                        <div>
                          <dt className="text-muted">Pickup</dt>
                          <dd className="font-medium">{formatDateTime(r.actualPickupAt ?? r.pickupAt)}</dd>
                        </div>
                        <div>
                          <dt className="text-muted">Expected return</dt>
                          <dd className={isOverdue ? "font-semibold text-red-600" : "font-medium"}>{formatDateTime(r.returnAt)}</dd>
                        </div>
                        <div>
                          <dt className="text-muted">Duration</dt>
                          <dd className="font-medium">
                            {r.status === "ACTIVE" ? `Day ${Math.min(elapsedDays + 1, r.days)} of ${r.days}` : `${r.days} days`}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-muted">Route</dt>
                          <dd className="truncate font-medium">
                            {r.pickupLocation.name} → {r.returnLocation.name}
                          </dd>
                        </div>
                      </dl>
                    </div>
                    <div className="space-y-3 md:col-span-2 xl:col-span-1 xl:text-right">
                      <p className="text-sm text-muted">
                        Total <span className="text-lg font-bold text-ink">{formatMoney(r.totalAmount)}</span>
                        {r.chargesAmount > 0 && <span className="block text-xs">incl. {formatMoney(r.chargesAmount)} additional charges</span>}
                        {balance > 0 && <span className="block text-xs font-semibold text-red-600">{formatMoney(balance)} outstanding</span>}
                      </p>
                      <div className="xl:flex xl:justify-end">
                        <ReservationActions
                          id={r.id}
                          status={r.status}
                          balance={balance}
                          returnAt={r.returnAt.toISOString()}
                          canHandOver={canHandOver(r.pickupAt)}
                          odometerKm={r.vehicle.odometerKm}
                          startOdometerKm={r.startOdometerKm}
                          returnLocationId={r.returnLocationId}
                          locations={locations}
                          can={{ write: false, manage: can(user.role, "rentals:manage"), pay: can(user.role, "transactions:write") }}
                        />
                      </div>
                    </div>
                  </div>
                </Card>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
