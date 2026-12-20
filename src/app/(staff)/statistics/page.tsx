import type { Metadata } from "next";
import Link from "next/link";
import { CalendarCheck, Clock, Gauge, Percent, PoundSterling } from "lucide-react";
import { requireStaff } from "@/lib/auth/session";
import { customerAcquisition, fleetPerformance, occupancyRate, reservationStats, revenueByPeriod, type Period } from "@/lib/services/statistics";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/badge";
import { PageHeader, StatCard, tableClass as t } from "@/components/ui/misc";
import { BarSeriesChart } from "@/components/charts/bar-series-chart";
import { cn } from "@/lib/cn";
import { formatMoney } from "@/lib/format";
import { oneOf, str } from "@/lib/search-params";

export const metadata: Metadata = { title: "Statistics" };
const PERIODS = ["daily", "weekly", "monthly", "annual"] as const;
const pct = (v: number) => `${(v * 100).toFixed(1)}%`;

export default async function StatisticsPage({ searchParams }: PageProps<"/statistics">) {
  await requireStaff("statistics:view");
  const sp = await searchParams;
  const period: Period = oneOf(str(sp, "period"), PERIODS) ?? "monthly";
  const [revenue, fleet, occupancy, res, acquisition] = await Promise.all([revenueByPeriod(period), fleetPerformance(), occupancyRate(30), reservationStats(), customerAcquisition()]);
  const periodTotal = revenue.reduce((s, r) => s + r.value, 0);
  const topRented = [...fleet].sort((a, b) => b.rentals - a.rentals).slice(0, 8);
  const maxRentals = Math.max(1, ...topRented.map((v) => v.rentals));
  const maxRevenue = Math.max(1, ...fleet.map((v) => v.revenue));

  return (
    <>
      <PageHeader title="Statistics" description="Business analytics calculated from live reservation and (simulated) payment data." />
      <div className="mb-6 grid grid-cols-2 gap-4 xl:grid-cols-5">
        <StatCard label="Occupancy (30 days)" value={pct(occupancy)} icon={<Gauge className="h-5 w-5" />} hint="Vehicle-days on rent" />
        <StatCard label="Avg rental length" value={`${res.avgDays.toFixed(1)} days`} icon={<Clock className="h-5 w-5" />} tone="blue" />
        <StatCard label="Avg booking value" value={formatMoney(Math.round(res.avgValue))} icon={<PoundSterling className="h-5 w-5" />} tone="green" />
        <StatCard label="Booking conversion" value={pct(res.conversionRate)} icon={<CalendarCheck className="h-5 w-5" />} hint="Confirmed or later" />
        <StatCard label="Cancellation rate" value={pct(res.cancellationRate)} icon={<Percent className="h-5 w-5" />} tone="amber" />
      </div>

      <Card className="mb-6">
        <CardHeader
          title="Revenue"
          description={`${formatMoney(periodTotal)} net in the period shown`}
          action={
            <div role="tablist" aria-label="Revenue period" className="flex rounded-xl bg-card-muted p-1">
              {PERIODS.map((p) => (
                <Link key={p} role="tab" aria-selected={p === period} href={`/statistics?period=${p}`} scroll={false} className={cn("rounded-lg px-3 py-1.5 text-sm font-medium capitalize", p === period ? "bg-card text-primary shadow-sm" : "text-muted hover:text-ink")}>
                  {p}
                </Link>
              ))}
            </div>
          }
        />
        <CardBody>
          <BarSeriesChart data={revenue} valueLabel="Net revenue" format="money" height={300} />
        </CardBody>
      </Card>

      <div className="mb-6 grid gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader title="Most rented vehicles" description="Bookings that went ahead, all time" />
          <CardBody>
            <ul className="space-y-3">
              {topRented.map((v) => (
                <li key={v.id}>
                  <div className="mb-1 flex justify-between text-sm">
                    <Link href={`/vehicles/${v.id}`} className="font-medium hover:text-primary">
                      {v.name}
                    </Link>
                    <span className="font-semibold">{v.rentals}</span>
                  </div>
                  <div className="h-2 rounded-full bg-card-muted" aria-hidden>
                    <div className="h-2 rounded-full bg-[var(--chart-1)]" style={{ width: `${(v.rentals / maxRentals) * 100}%` }} />
                  </div>
                </li>
              ))}
            </ul>
          </CardBody>
        </Card>
        <Card>
          <CardHeader title="New customers" description="Customer acquisition per month" />
          <CardBody>
            <BarSeriesChart data={acquisition} valueLabel="New customers" color="var(--chart-2)" height={240} />
          </CardBody>
        </Card>
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <Card>
          <CardHeader title="Revenue per vehicle" description="Booked value of confirmed, active and completed rentals" />
          <div className={`${t.wrap} mt-3`}>
            <table className={t.table}>
              <thead>
                <tr>
                  <th scope="col" className={t.th}>Vehicle</th>
                  <th scope="col" className={`${t.th} text-right`}>Rentals</th>
                  <th scope="col" className={`${t.th} text-right`}>Days rented</th>
                  <th scope="col" className={`${t.th} w-1/3`}>Revenue</th>
                </tr>
              </thead>
              <tbody>
                {fleet.map((v) => (
                  <tr key={v.id} className={t.tr}>
                    <td className={`${t.td} font-medium`}>{v.name}</td>
                    <td className={`${t.td} text-right`}>{v.rentals}</td>
                    <td className={`${t.td} text-right`}>{v.days}</td>
                    <td className={t.td}>
                      <div className="flex items-center gap-3">
                        <div className="h-2 flex-1 rounded-full bg-card-muted" aria-hidden>
                          <div className="h-2 rounded-full bg-[var(--chart-4)]" style={{ width: `${(v.revenue / maxRevenue) * 100}%` }} />
                        </div>
                        <span className="w-24 text-right font-semibold">{formatMoney(v.revenue)}</span>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="h-4" />
        </Card>
        <Card>
          <CardHeader title="Reservations by status" description={`${res.total} reservations in total`} />
          <CardBody>
            <ul className="space-y-3">
              {res.byStatus.map((s) => (
                <li key={s.status} className="flex items-center justify-between">
                  <StatusBadge status={s.status} />
                  <span className="text-sm font-semibold">
                    {s.count} <span className="font-normal text-muted">({pct(res.total ? s.count / res.total : 0)})</span>
                  </span>
                </li>
              ))}
            </ul>
          </CardBody>
        </Card>
      </div>
    </>
  );
}
