import type { Metadata } from "next";
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { db } from "@/lib/db";
import type { Prisma } from "@/generated/prisma/client";
import { requireStaff } from "@/lib/auth/session";
import { Card, CardBody } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/badge";
import { EmptyState, PageHeader } from "@/components/ui/misc";
import { buttonClass } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { formatDate, toDateInput, formatNamed } from "@/lib/format";
import { oneOf, str } from "@/lib/search-params";

export const metadata: Metadata = { title: "Calendar" };

const VIEWS = ["month", "week", "day"] as const;
type View = (typeof VIEWS)[number];
const DAY = 86400000;

const BAR: Record<string, string> = {
  PENDING: "bg-amber-100 text-amber-900 border-amber-300 dark:bg-amber-500/20 dark:text-amber-200",
  CONFIRMED: "bg-sky-100 text-sky-900 border-sky-300 dark:bg-sky-500/20 dark:text-sky-200",
  ACTIVE: "bg-primary-soft text-primary border-primary/40",
  COMPLETED: "bg-emerald-100 text-emerald-900 border-emerald-300 dark:bg-emerald-500/20 dark:text-emerald-200",
};

function startOfDay(d: Date) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

function range(view: View, anchor: Date) {
  const a = startOfDay(anchor);
  if (view === "day") return { from: a, to: new Date(a.getTime() + DAY) };
  if (view === "week") {
    const monday = new Date(a.getTime() - ((a.getDay() + 6) % 7) * DAY);
    return { from: monday, to: new Date(monday.getTime() + 7 * DAY) };
  }
  const first = new Date(a.getFullYear(), a.getMonth(), 1);
  const gridStart = new Date(first.getTime() - ((first.getDay() + 6) % 7) * DAY);
  const last = new Date(a.getFullYear(), a.getMonth() + 1, 1);
  const weeks = Math.ceil((last.getTime() - gridStart.getTime()) / (7 * DAY));
  return { from: gridStart, to: new Date(gridStart.getTime() + weeks * 7 * DAY) };
}

function shift(view: View, anchor: Date, dir: 1 | -1) {
  const d = new Date(anchor);
  if (view === "day") d.setDate(d.getDate() + dir);
  else if (view === "week") d.setDate(d.getDate() + 7 * dir);
  else d.setMonth(d.getMonth() + dir, 1);
  return d;
}

export default async function CalendarPage({ searchParams }: PageProps<"/calendar">) {
  await requireStaff("reservations:view");
  const sp = await searchParams;
  const view: View = oneOf(str(sp, "view"), VIEWS) ?? "month";
  const parsed = new Date(`${str(sp, "date")}T12:00`);
  const anchor = Number.isNaN(parsed.getTime()) ? new Date() : parsed;
  const { from, to } = range(view, anchor);

  const reservations = await db.reservation.findMany({
    where: { status: { not: "CANCELLED" }, pickupAt: { lt: to }, returnAt: { gt: from } },
    orderBy: { pickupAt: "asc" },
    include: { vehicle: { select: { id: true, brand: true, model: true, registrationNumber: true } }, customer: { select: { firstName: true, lastName: true } } },
  });

  const href = (v: View, d: Date) => `/calendar?view=${v}&date=${toDateInput(d)}`;
  const title =
    view === "month"
      ? formatNamed(anchor, { month: "long", year: "numeric" })
      : view === "week"
        ? `${formatDate(from)} – ${formatDate(new Date(to.getTime() - DAY))}`
        : formatNamed(anchor, { weekday: "long", day: "numeric", month: "long", year: "numeric" });

  return (
    <>
      <PageHeader title="Calendar" description="Rental schedule with pickups, returns and vehicle availability." />
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line p-4 sm:p-5">
          <div className="flex items-center gap-2">
            <Link href={href(view, shift(view, anchor, -1))} className={buttonClass("ghost", "icon")} aria-label="Previous period">
              <ChevronLeft className="h-5 w-5" />
            </Link>
            <Link href={href(view, new Date())} className={buttonClass("outline", "sm")}>
              Today
            </Link>
            <Link href={href(view, shift(view, anchor, 1))} className={buttonClass("ghost", "icon")} aria-label="Next period">
              <ChevronRight className="h-5 w-5" />
            </Link>
            <h2 className="ml-2 text-lg font-bold" aria-live="polite">
              {title}
            </h2>
          </div>
          <div role="tablist" aria-label="Calendar view" className="flex rounded-xl bg-card-muted p-1">
            {VIEWS.map((v) => (
              <Link key={v} role="tab" aria-selected={v === view} href={href(v, anchor)} className={cn("rounded-lg px-3 py-1.5 text-sm font-medium capitalize", v === view ? "bg-card text-primary shadow-sm" : "text-muted hover:text-ink")}>
                {v}
              </Link>
            ))}
          </div>
        </div>
        <div className="flex flex-wrap gap-3 px-5 pt-4 text-xs" aria-label="Legend">
          {Object.keys(BAR).map((s) => (
            <span key={s} className={cn("rounded-md border px-2 py-0.5 font-medium", BAR[s])}>
              {s.charAt(0) + s.slice(1).toLowerCase()}
            </span>
          ))}
        </div>
        <CardBody>
          {view === "month" && <MonthView from={from} to={to} anchor={anchor} reservations={reservations} href={href} />}
          {view === "week" && <WeekView from={from} reservations={reservations} />}
          {view === "day" && <DayView day={from} reservations={reservations} />}
        </CardBody>
      </Card>
    </>
  );
}

type Res = Prisma.ReservationGetPayload<{ include: { vehicle: { select: { id: true; brand: true; model: true; registrationNumber: true } }; customer: { select: { firstName: true; lastName: true } } } }>;

function MonthView({ from, to, anchor, reservations, href }: { from: Date; to: Date; anchor: Date; reservations: Res[]; href: (v: View, d: Date) => string }) {
  const days: Date[] = [];
  for (let t = from.getTime(); t < to.getTime(); t += DAY) days.push(new Date(t));
  const today = startOfDay(new Date()).getTime();
  return (
    <div className="overflow-x-auto">
      <div className="grid min-w-[720px] grid-cols-7 gap-px overflow-hidden rounded-2xl border border-line bg-line">
        {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => (
          <div key={d} className="bg-card-muted px-2 py-2 text-center text-xs font-semibold text-muted">
            {d}
          </div>
        ))}
        {days.map((d) => {
          const start = d.getTime();
          const events = reservations.filter((r) => r.pickupAt.getTime() < start + DAY && r.returnAt.getTime() > start);
          const pickups = events.filter((r) => r.pickupAt.getTime() >= start);
          const returns = events.filter((r) => r.returnAt.getTime() < start + DAY);
          const inMonth = d.getMonth() === anchor.getMonth();
          return (
            <div key={start} className={cn("min-h-28 bg-card p-1.5", !inMonth && "bg-card-muted/60")}>
              <Link href={href("day", d)} className={cn("mb-1 inline-grid h-7 w-7 place-items-center rounded-full text-xs font-semibold hover:bg-primary-soft", start === today ? "bg-primary text-white hover:bg-primary" : inMonth ? "text-ink" : "text-muted")} aria-label={`${formatDate(d)}: ${events.length} reservations`}>
                {d.getDate()}
              </Link>
              <div className="space-y-1 text-[0.7rem] leading-tight">
                {pickups.slice(0, 2).map((r) => (
                  <Link key={`p${r.id}`} href={`/reservations/${r.id}`} className={cn("block truncate rounded-md border px-1.5 py-0.5", BAR[r.status])}>
                    ↑ {r.vehicle.brand} {r.vehicle.model}
                  </Link>
                ))}
                {returns.slice(0, 2).map((r) => (
                  <Link key={`r${r.id}`} href={`/reservations/${r.id}`} className={cn("block truncate rounded-md border px-1.5 py-0.5 opacity-80", BAR[r.status])}>
                    ↓ {r.vehicle.brand} {r.vehicle.model}
                  </Link>
                ))}
                {events.length > 0 && (
                  <Link href={href("day", d)} className="block px-1 text-muted hover:text-primary">
                    {events.length} on rent{pickups.length + returns.length > 4 ? ` · +${pickups.length + returns.length - 4} more` : ""}
                  </Link>
                )}
              </div>
            </div>
          );
        })}
      </div>
      <p className="mt-3 text-xs text-muted">↑ pickup · ↓ return. Select a date to open the day view.</p>
    </div>
  );
}

function WeekView({ from, reservations }: { from: Date; reservations: Res[] }) {
  const vehicles = Array.from(new Map(reservations.map((r) => [r.vehicle.id, r.vehicle])).values()).sort((a, b) => a.brand.localeCompare(b.brand));
  const span = 7 * DAY;
  if (vehicles.length === 0) return <EmptyState title="No rentals this week" />;
  return (
    <div className="overflow-x-auto">
      <div className="min-w-[820px]">
        <div className="grid grid-cols-[11rem_repeat(7,1fr)] border-b border-line pb-2 text-xs font-semibold text-muted">
          <span>Vehicle</span>
          {Array.from({ length: 7 }, (_, i) => (
            <span key={i} className="text-center">
              {formatNamed(new Date(from.getTime() + i * DAY), { weekday: "short", day: "numeric" })}
            </span>
          ))}
        </div>
        {vehicles.map((v) => (
          <div key={v.id} className="grid grid-cols-[11rem_1fr] items-center border-b border-line py-2">
            <Link href={`/vehicles/${v.id}`} className="truncate pr-2 text-sm font-medium hover:text-primary">
              {v.brand} {v.model}
            </Link>
            <div className="relative h-8 rounded-lg bg-[repeating-linear-gradient(90deg,transparent,transparent_calc(100%/7_-_1px),var(--wc-line)_calc(100%/7_-_1px),var(--wc-line)_calc(100%/7))]">
              {reservations
                .filter((r) => r.vehicle.id === v.id)
                .map((r) => {
                  const left = Math.max(0, (r.pickupAt.getTime() - from.getTime()) / span);
                  const right = Math.min(1, (r.returnAt.getTime() - from.getTime()) / span);
                  return (
                    <Link
                      key={r.id}
                      href={`/reservations/${r.id}`}
                      title={`${r.code} · ${r.customer.firstName} ${r.customer.lastName} · ${r.status}`}
                      className={cn("absolute inset-y-0.5 truncate rounded-md border px-2 text-[0.7rem] font-medium leading-7", BAR[r.status])}
                      style={{ left: `${left * 100}%`, width: `${Math.max(2, (right - left) * 100)}%` }}
                    >
                      {r.customer.firstName} {r.customer.lastName[0]}.
                    </Link>
                  );
                })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function DayView({ day, reservations }: { day: Date; reservations: Res[] }) {
  const end = day.getTime() + DAY;
  const pickups = reservations.filter((r) => r.pickupAt.getTime() >= day.getTime() && r.pickupAt.getTime() < end);
  const returns = reservations.filter((r) => r.returnAt.getTime() >= day.getTime() && r.returnAt.getTime() < end);
  const onRent = reservations.filter((r) => !pickups.includes(r) && !returns.includes(r));
  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <DayList title="Pickups" items={pickups} at={(r) => r.pickupAt} />
      <DayList title="Returns" items={returns} at={(r) => r.returnAt} />
      <DayList title="On rent all day" items={onRent} at={() => null} />
    </div>
  );
}

function DayList({ title, items, at }: { title: string; items: Res[]; at: (r: Res) => Date | null }) {
  const time = (d: Date) => formatNamed(d, { hour: "2-digit", minute: "2-digit" });
  return (
    <section>
      <h3 className="mb-3 font-semibold">
        {title} <span className="text-muted">({items.length})</span>
      </h3>
      {items.length === 0 ? (
        <p className="rounded-2xl bg-card-muted p-4 text-sm text-muted">None</p>
      ) : (
        <ul className="space-y-2">
          {items.map((r) => (
            <li key={r.id}>
              <Link href={`/reservations/${r.id}`} className="flex items-center gap-3 rounded-2xl border border-line p-3 hover:border-primary">
                {at(r) && <span className="w-12 text-sm font-bold text-primary">{time(at(r)!)}</span>}
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold">
                    {r.vehicle.brand} {r.vehicle.model}
                  </span>
                  <span className="block truncate text-xs text-muted">
                    {r.customer.firstName} {r.customer.lastName} · {r.code}
                  </span>
                </span>
                <StatusBadge status={r.status} />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
