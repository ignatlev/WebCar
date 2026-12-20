"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, BadgePercent, CalendarCheck, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { SelectField, TextAreaField, TextField } from "@/components/ui/field";
import { useToast } from "@/components/ui/toast";
import { VehiclePhoto } from "@/components/vehicles/vehicle-photo";
import { api } from "@/lib/client-api";
import { formatDateTime, formatMoney, toDateTimeLocal } from "@/lib/format";
import { conflictingRanges } from "@/lib/availability";
import { AvailabilityCalendar, type AvailabilityData } from "@/components/reservations/availability-calendar";
import { EXTRAS, EXTRA_CODES, type ExtraCode, type Quote } from "@/lib/pricing";

type Option = { id: string; label: string };
type VehicleOption = { id: string; label: string; dailyRate: number; imageUrl: string | null };

function defaultPickup() {
  const d = new Date(Date.now() + 24 * 60 * 60 * 1000);
  d.setHours(10, 0, 0, 0);
  return d;
}

export function ReservationForm({
  mode = "staff",
  customers = [],
  vehicles,
  locations,
  defaults = {},
}: {
  mode?: "staff" | "portal";
  customers?: Option[];
  vehicles: VehicleOption[];
  locations: Option[];
  defaults?: { customerId?: string; vehicleId?: string; pickupAt?: string; returnAt?: string; locationId?: string };
}) {
  const router = useRouter();
  const toast = useToast();
  const pickup = defaults.pickupAt ? new Date(defaults.pickupAt) : defaultPickup();
  const ret = defaults.returnAt ? new Date(defaults.returnAt) : new Date(pickup.getTime() + 3 * 24 * 60 * 60 * 1000);
  const [form, setForm] = useState({
    customerId: defaults.customerId ?? "",
    vehicleId: defaults.vehicleId ?? "",
    pickupLocationId: defaults.locationId ?? locations[0]?.id ?? "",
    returnLocationId: defaults.locationId ?? locations[0]?.id ?? "",
    pickupAt: toDateTimeLocal(pickup),
    returnAt: toDateTimeLocal(ret),
    dealCode: "",
    notes: "",
  });
  const [extras, setExtras] = useState<ExtraCode[]>([]);
  const [quote, setQuote] = useState<Quote | null>(null);
  const [quoteError, setQuoteError] = useState<string | null>(null);
  const [quoting, setQuoting] = useState(false);
  const [fields, setFields] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [availability, setAvailability] = useState<AvailabilityData | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [minPickup] = useState(() => toDateTimeLocal(new Date()));
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const vehicle = vehicles.find((v) => v.id === form.vehicleId);
  const payloadDates = () => ({ pickupAt: new Date(form.pickupAt).toISOString(), returnAt: new Date(form.returnAt).toISOString() });

  const pickupDate = form.pickupAt ? new Date(form.pickupAt) : null;
  const returnDate = form.returnAt ? new Date(form.returnAt) : null;
  const datesValid = !!pickupDate && !!returnDate && !Number.isNaN(pickupDate.getTime()) && !Number.isNaN(returnDate.getTime()) && returnDate > pickupDate;
  const clashes = availability && availability.vehicleId === form.vehicleId && datesValid ? conflictingRanges(availability.booked, pickupDate!, returnDate!) : [];
  const availabilityError = clashes.length
    ? `Not available: this vehicle is already booked ${clashes.map((c) => `${formatDateTime(c.start)} – ${formatDateTime(c.end)}`).join("; ")}.`
    : null;

  function applyRange(start: Date, end: Date) {
    const p = new Date(form.pickupAt || toDateTimeLocal(defaultPickup()));
    const r = new Date(form.returnAt || form.pickupAt || toDateTimeLocal(defaultPickup()));
    const nextPickup = new Date(start);
    nextPickup.setHours(p.getHours(), p.getMinutes(), 0, 0);
    let nextReturn = new Date(end);
    nextReturn.setHours(r.getHours(), r.getMinutes(), 0, 0);
    if (nextReturn <= nextPickup) {
      nextReturn = new Date(end);
      nextReturn.setDate(nextReturn.getDate() + 1);
      nextReturn.setHours(nextPickup.getHours(), nextPickup.getMinutes(), 0, 0);
    }
    setForm((f) => ({ ...f, pickupAt: toDateTimeLocal(nextPickup), returnAt: toDateTimeLocal(nextReturn) }));
    setFields((x) => ({ ...x, pickupAt: "", returnAt: "" }));
  }

  useEffect(() => {
    if (!form.vehicleId || !form.pickupAt || !form.returnAt) return;
    let cancelled = false;
    const t = setTimeout(async () => {
      setQuoting(true);
      const res = await api<{ quote: Quote }>("POST", "/api/reservations/quote", { vehicleId: form.vehicleId, ...payloadDates(), extras, dealCode: form.dealCode });
      if (cancelled) return;
      setQuoting(false);
      if (res.ok) {
        setQuote(res.data.quote);
        setQuoteError(null);
      } else {
        setQuote(null);
        setQuoteError(res.error);
      }
    }, 400);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [form.vehicleId, form.pickupAt, form.returnAt, form.dealCode, extras]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (mode === "staff" && !form.customerId) errs.customerId = "Select a customer";
    if (!form.vehicleId) errs.vehicleId = "Select a vehicle";
    if (!datesValid) errs.returnAt = "Return must be after pickup";
    else if (pickupDate! < new Date()) errs.pickupAt = "Pickup cannot be in the past";
    if (availabilityError) errs.pickupAt = availabilityError;
    if (Object.keys(errs).length) {
      setFields(errs);
      return;
    }
    setSaving(true);
    const res = await api<{ id: string; code: string }>("POST", mode === "portal" ? "/api/portal/reservations" : "/api/reservations", {
      ...form,
      ...payloadDates(),
      extras,
    });
    setSaving(false);
    if (!res.ok) {
      setFields(res.fields ?? {});
      toast.error(res.error);
      if (res.status === 409) setRefreshKey((k) => k + 1);
      return;
    }
    toast.success(mode === "portal" ? `Booking ${res.data.code} received. Pay online to confirm it.` : `Reservation ${res.data.code} created as Pending.`);
    router.push(mode === "portal" ? `/portal/reservations/${res.data.id}?created=1` : `/reservations/${res.data.id}?created=1`);
    router.refresh();
  }

  return (
    <form onSubmit={submit} noValidate className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_24rem]">
      <div className="space-y-6">
        <Card>
          <CardHeader title="Booking details" />
          <CardBody className="grid gap-4 sm:grid-cols-2">
            {mode === "staff" && (
              <SelectField label="Customer" value={form.customerId} onChange={set("customerId")} error={fields.customerId} required wrapperClassName="sm:col-span-2">
                <option value="">Select a customer…</option>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </SelectField>
            )}
            <SelectField label="Vehicle" value={form.vehicleId} onChange={set("vehicleId")} error={fields.vehicleId} required wrapperClassName="sm:col-span-2">
              <option value="">Select a vehicle…</option>
              {vehicles.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.label} — {formatMoney(v.dailyRate)}/day
                </option>
              ))}
            </SelectField>
            <SelectField label="Pickup location" value={form.pickupLocationId} onChange={set("pickupLocationId")} error={fields.pickupLocationId} required>
              {locations.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.label}
                </option>
              ))}
            </SelectField>
            <SelectField label="Return location" value={form.returnLocationId} onChange={set("returnLocationId")} error={fields.returnLocationId} required>
              {locations.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.label}
                </option>
              ))}
            </SelectField>
            <TextField label="Pickup date & time" type="datetime-local" value={form.pickupAt} min={minPickup} onChange={set("pickupAt")} error={fields.pickupAt || availabilityError || undefined} required />
            <TextField label="Return date & time" type="datetime-local" value={form.returnAt} min={form.pickupAt} onChange={set("returnAt")} error={fields.returnAt} required />
          </CardBody>
        </Card>

        <Card>
          <CardHeader
            title="Availability"
            description="Green days are free, red days are booked. Pick a start day and then a return day; times are taken from the fields above."
          />
          <CardBody>
            <AvailabilityCalendar
              vehicleId={form.vehicleId || undefined}
              selectedStart={datesValid ? pickupDate : null}
              selectedEnd={datesValid ? returnDate : null}
              onSelectRange={applyRange}
              onData={setAvailability}
              refreshKey={refreshKey}
            />
            {datesValid && form.vehicleId && availability && !availabilityError && (
              <p className="mt-4 flex items-center gap-2 text-sm font-medium text-emerald-700 dark:text-emerald-300" role="status">
                <CalendarCheck className="h-4 w-4" aria-hidden /> The vehicle is free for the selected period.
              </p>
            )}
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Additional services" description="Charged per rental day" />
          <CardBody className="grid gap-3 sm:grid-cols-2">
            {EXTRA_CODES.map((code) => (
              <label key={code} className="flex cursor-pointer items-center gap-3 rounded-2xl border border-line p-3.5 has-[:checked]:border-primary has-[:checked]:bg-primary-soft">
                <input
                  type="checkbox"
                  className="h-4 w-4 accent-[var(--wc-primary)]"
                  checked={extras.includes(code)}
                  onChange={(e) => setExtras((x) => (e.target.checked ? [...x, code] : x.filter((c) => c !== code)))}
                />
                <span className="flex-1 text-sm font-medium">{EXTRAS[code].label}</span>
                <span className="text-sm text-muted">{formatMoney(EXTRAS[code].perDay)}/day</span>
              </label>
            ))}
          </CardBody>
        </Card>

        <Card>
          <CardBody className="grid gap-4 sm:grid-cols-2">
            <TextField label="Promo code" value={form.dealCode} onChange={set("dealCode")} error={fields.dealCode} placeholder="e.g. WEEKLY15" className="uppercase" />
            <TextAreaField label="Notes" value={form.notes} onChange={set("notes")} rows={2} />
          </CardBody>
        </Card>
      </div>

      <div className="space-y-4 xl:sticky xl:top-24 xl:self-start">
        <Card className="overflow-hidden">
          <div className="relative aspect-[16/9] bg-card-muted">
            {vehicle?.imageUrl ? (
              <VehiclePhoto src={vehicle.imageUrl} alt={vehicle.label} fill sizes="24rem" className="object-cover" />
            ) : (
              <div className="grid h-full place-items-center text-sm text-muted">Select a vehicle</div>
            )}
          </div>
          <CardBody>
            <h2 className="text-lg font-bold">{vehicle?.label ?? "Price summary"}</h2>
            <div aria-live="polite" className="mt-4">
              {quoting && (
                <p className="flex items-center gap-2 text-sm text-muted">
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> Calculating price…
                </p>
              )}
              {!quoting && quoteError && (
                <p className="flex gap-2 rounded-xl bg-red-50 p-3 text-sm text-red-700 dark:bg-red-500/10 dark:text-red-300" role="alert">
                  <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden /> {quoteError}
                </p>
              )}
              {!quoting && quote && (
                <dl className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <dt className="text-muted">
                      {formatMoney(quote.dailyRate)} × {quote.days} day{quote.days > 1 ? "s" : ""}
                    </dt>
                    <dd>{formatMoney(quote.baseAmount)}</dd>
                  </div>
                  {quote.extrasAmount > 0 && (
                    <div className="flex justify-between">
                      <dt className="text-muted">Additional services</dt>
                      <dd>{formatMoney(quote.extrasAmount)}</dd>
                    </div>
                  )}
                  {quote.discountAmount > 0 && (
                    <div className="flex justify-between text-emerald-700 dark:text-emerald-300">
                      <dt className="flex items-center gap-1">
                        <BadgePercent className="h-4 w-4" aria-hidden /> Discount ({form.dealCode.toUpperCase()})
                      </dt>
                      <dd>−{formatMoney(quote.discountAmount)}</dd>
                    </div>
                  )}
                  <div className="flex justify-between border-t border-line pt-3 text-base font-bold">
                    <dt>Total</dt>
                    <dd className="text-primary">{formatMoney(quote.totalAmount)}</dd>
                  </div>
                </dl>
              )}
              {!quoting && !quote && !quoteError && <p className="text-sm text-muted">Choose a vehicle and dates to see the price.</p>}
            </div>
          </CardBody>
        </Card>
        <Button type="submit" size="lg" className="w-full" loading={saving} disabled={!!quoteError || !!availabilityError}>
          {mode === "portal" ? "Request booking" : "Create reservation"}
        </Button>
        <p className="text-center text-xs text-muted">Availability and price are re-checked on the server when you submit.</p>
      </div>
    </form>
  );
}
