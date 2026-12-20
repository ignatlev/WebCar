import { Clock, MapPin } from "lucide-react";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { formatDateTime, formatMoney, titleCase, formatKm } from "@/lib/format";
import type { ReservationDetail } from "@/lib/services/reservation-view";

export function ReservationSummary({ r }: { r: ReservationDetail }) {
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Card>
        <CardHeader title="Schedule" />
        <CardBody>
          <ol className="relative space-y-6 border-l-2 border-dashed border-line pl-6">
            <li>
              <span className="absolute -left-[0.55rem] mt-1 h-4 w-4 rounded-full border-4 border-card bg-primary" aria-hidden />
              <p className="text-xs font-semibold uppercase tracking-wide text-muted">Pickup</p>
              <p className="font-semibold">{formatDateTime(r.pickupAt)}</p>
              <p className="flex items-center gap-1 text-sm text-muted">
                <MapPin className="h-3.5 w-3.5" aria-hidden /> {r.pickupLocation.name}, {r.pickupLocation.city}
              </p>
              {r.actualPickupAt && <p className="text-xs text-muted">Handed over {formatDateTime(r.actualPickupAt)}{r.startOdometerKm !== null && ` · ${formatKm(r.startOdometerKm)}`}</p>}
            </li>
            <li>
              <span className="absolute -left-[0.55rem] mt-1 h-4 w-4 rounded-full border-4 border-card bg-primary" aria-hidden />
              <p className="text-xs font-semibold uppercase tracking-wide text-muted">Return</p>
              <p className="font-semibold">{formatDateTime(r.returnAt)}</p>
              <p className="flex items-center gap-1 text-sm text-muted">
                <MapPin className="h-3.5 w-3.5" aria-hidden /> {r.returnLocation.name}, {r.returnLocation.city}
              </p>
              {r.actualReturnAt && <p className="text-xs text-muted">Returned {formatDateTime(r.actualReturnAt)}{r.endOdometerKm !== null && ` · ${formatKm(r.endOdometerKm)}`}</p>}
              {r.status === "ACTIVE" && r.returnAt < new Date() && <Badge tone="red" className="mt-2">Overdue</Badge>}
            </li>
          </ol>
          <p className="mt-6 flex items-center gap-1.5 text-sm text-muted">
            <Clock className="h-4 w-4" aria-hidden /> {r.days} rental day{r.days > 1 ? "s" : ""}
          </p>
        </CardBody>
      </Card>
      <Card>
        <CardHeader title="Price breakdown" action={<StatusBadge status={r.paymentState} />} />
        <CardBody>
          <dl className="space-y-2 text-sm">
            <div className="flex justify-between">
              <dt className="text-muted">
                {formatMoney(r.dailyRate)} × {r.days} day{r.days > 1 ? "s" : ""}
              </dt>
              <dd>{formatMoney(r.baseAmount)}</dd>
            </div>
            {r.extrasList.map((e) => (
              <div key={e.code} className="flex justify-between">
                <dt className="text-muted">
                  {e.label} ({formatMoney(e.perDay)}/day)
                </dt>
                <dd>{formatMoney(e.perDay * r.days)}</dd>
              </div>
            ))}
            {r.discountAmount > 0 && (
              <div className="flex justify-between text-emerald-700 dark:text-emerald-300">
                <dt>Discount {r.deal ? `(${r.deal.code})` : ""}</dt>
                <dd>−{formatMoney(r.discountAmount)}</dd>
              </div>
            )}
            {r.charges.map((c) => (
              <div key={c.id} className="flex justify-between">
                <dt className="text-muted">{c.description}</dt>
                <dd>{formatMoney(c.amount)}</dd>
              </div>
            ))}
            <div className="flex justify-between border-t border-line pt-3 text-base font-bold">
              <dt>Total</dt>
              <dd>{formatMoney(r.totalAmount)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-muted">Paid (net, simulated)</dt>
              <dd>{formatMoney(r.paid)}</dd>
            </div>
            {r.status !== "CANCELLED" && (
              <div className="flex justify-between font-semibold">
                <dt>Balance due</dt>
                <dd className={r.balance > 0 ? "text-red-600" : "text-emerald-600"}>{formatMoney(Math.max(0, r.balance))}</dd>
              </div>
            )}
          </dl>
          {r.transactions.length > 0 && (
            <ul className="mt-5 space-y-2 border-t border-line pt-4 text-sm">
              {r.transactions.map((t) => (
                <li key={t.id} className="flex items-center justify-between gap-2">
                  <span className="min-w-0 truncate text-muted">
                    {formatDateTime(t.processedAt ?? t.createdAt)} · {titleCase(t.method)}
                    {t.cardLast4 ? ` ••${t.cardLast4}` : ""}
                  </span>
                  <span className="flex items-center gap-2">
                    <span className="font-medium">
                      {t.type === "REFUND" ? "−" : ""}
                      {formatMoney(t.amount)}
                    </span>
                    <StatusBadge status={t.type === "REFUND" ? "REFUND" : t.status} />
                  </span>
                </li>
              ))}
            </ul>
          )}
        </CardBody>
      </Card>
    </div>
  );
}
