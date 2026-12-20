"use client";

import { useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Loader2 } from "lucide-react";
import { addDays, dayInfo, monthGrid, startOfDay, type BookedRange, type DayStatus } from "@/lib/availability";
import { cn } from "@/lib/cn";
import { formatNamed } from "@/lib/format";

export type AvailabilityData = { vehicleId: string; bookable: boolean; booked: BookedRange[] };

const STATUS_LABEL: Record<DayStatus, string> = {
  available: "available",
  partial: "partly booked",
  booked: "booked",
  past: "in the past",
  unavailable: "not bookable",
};

const STATUS_CLASS: Record<DayStatus, string> = {
  available:
    "border-emerald-200 bg-emerald-50 text-emerald-900 hover:border-emerald-400 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-200",
  partial:
    "border-amber-300 text-amber-950 hover:border-amber-500 dark:border-amber-500/40 dark:text-amber-100 [background:linear-gradient(135deg,var(--wc-avail)_50%,var(--wc-partial)_50%)]",
  booked: "border-red-200 bg-red-50 text-red-700 line-through decoration-2 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300",
  past: "border-transparent text-muted/50",
  unavailable: "border-line bg-card-muted text-muted",
};

const pad = (n: number) => String(n).padStart(2, "0");
const hm = (d: Date) => (d.getHours() === 0 && d.getMinutes() === 0 && d.getSeconds() === 0 && d.getMilliseconds() === 0 ? null : `${pad(d.getHours())}:${pad(d.getMinutes())}`);
const sliceLabel = (s: { from: Date; to: Date }) => `${hm(s.from) ?? "00:00"}–${hm(s.to) ?? "24:00"}`;
const sameDay = (a: Date, b: Date) => startOfDay(a).getTime() === startOfDay(b).getTime();

export function AvailabilityCalendar({
  vehicleId,
  selectedStart,
  selectedEnd,
  onSelectRange,
  onData,
  refreshKey = 0,
  months = 2,
  className,
}: {
  vehicleId?: string;
  selectedStart?: Date | null;
  selectedEnd?: Date | null;
  onSelectRange?: (start: Date, end: Date) => void;
  onData?: (data: AvailabilityData | null) => void;
  refreshKey?: number;
  months?: number;
  className?: string;
}) {
  const [today] = useState(() => startOfDay(new Date()));
  const [offset, setOffset] = useState(0);
  const [state, setState] = useState<{ key: string; data: AvailabilityData | null; error: string | null }>({ key: "", data: null, error: null });
  const [anchor, setAnchor] = useState<Date | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const windowStart = useMemo(() => new Date(today.getFullYear(), today.getMonth(), 1), [today]);
  const windowEnd = useMemo(() => new Date(today.getFullYear(), today.getMonth() + 12, 1), [today]);
  const requestKey = vehicleId ? `${vehicleId}:${refreshKey}` : "";

  useEffect(() => {
    if (!vehicleId) return;
    let alive = true;
    const qs = new URLSearchParams({ from: windowStart.toISOString(), to: windowEnd.toISOString() });
    fetch(`/api/vehicles/${encodeURIComponent(vehicleId)}/availability?${qs}`, { cache: "no-store" })
      .then(async (r) => {
        const body = await r.json().catch(() => null);
        if (!alive) return;
        if (r.ok && body) setState({ key: requestKey, data: body, error: null });
        else setState({ key: requestKey, data: null, error: body?.error ?? "Availability could not be loaded." });
      })
      .catch(() => alive && setState({ key: requestKey, data: null, error: "Availability could not be loaded." }));
    return () => {
      alive = false;
    };
  }, [vehicleId, requestKey, windowStart, windowEnd]);

  const loading = !!vehicleId && state.key !== requestKey;
  const data = state.key === requestKey ? state.data : null;

  useEffect(() => {
    onData?.(loading ? null : data);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, loading]);

  if (!vehicleId) return <p className={cn("text-sm text-muted", className)}>Select a vehicle to see its availability.</p>;

  const shownMonths = Array.from({ length: months }, (_, i) => new Date(windowStart.getFullYear(), windowStart.getMonth() + offset + i, 1));
  const maxOffset = 12 - months;
  const weekdays = Array.from({ length: 7 }, (_, i) => formatNamed(addDays(new Date(2024, 0, 1), i), { weekday: "short" }));

  function pick(day: Date) {
    if (!onSelectRange || !data) return;
    setMessage(null);
    if (!anchor || day < anchor) {
      setAnchor(day);
      setMessage("Now choose the return day.");
      return;
    }
    for (let d = anchor; d <= day; d = addDays(d, 1)) {
      if (dayInfo(d, data.booked, { now: today, bookable: data.bookable }).status === "booked") {
        setAnchor(null);
        setMessage("That period includes booked days. Please choose dates that are all free.");
        return;
      }
    }
    onSelectRange(anchor, day);
    setAnchor(null);
  }

  const inSelection = (d: Date) => {
    const start = anchor ?? selectedStart ?? null;
    const end = anchor ? null : selectedEnd ?? null;
    if (!start) return false;
    if (!end) return sameDay(d, start);
    return startOfDay(d) >= startOfDay(start) && startOfDay(d) <= startOfDay(end);
  };

  return (
    <div className={cn("space-y-4", className)}>
      <div className="flex items-center justify-between gap-2">
        <button type="button" onClick={() => setOffset((o) => Math.max(0, o - 1))} disabled={offset === 0} className="rounded-xl p-2 text-muted hover:bg-card-muted disabled:opacity-30" aria-label="Previous month">
          <ChevronLeft className="h-5 w-5" aria-hidden />
        </button>
        <p className="text-sm font-semibold" aria-live="polite">
          {shownMonths.map((m) => formatNamed(m, { month: "long", year: "numeric" })).join(" – ")}
        </p>
        <button type="button" onClick={() => setOffset((o) => Math.min(maxOffset, o + 1))} disabled={offset >= maxOffset} className="rounded-xl p-2 text-muted hover:bg-card-muted disabled:opacity-30" aria-label="Next month">
          <ChevronRight className="h-5 w-5" aria-hidden />
        </button>
      </div>

      {loading && (
        <p className="flex items-center gap-2 text-sm text-muted">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> Loading availability…
        </p>
      )}
      {!loading && state.error && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700 dark:bg-red-500/10 dark:text-red-300">{state.error}</p>}
      {!loading && data && !data.bookable && (
        <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-500/10 dark:text-amber-200">This vehicle is currently in maintenance or withdrawn and cannot be booked.</p>
      )}

      {data && (
        <div className={cn("grid gap-6", months > 1 && "md:grid-cols-2")}>
          {shownMonths.map((m) => (
            <div key={m.toISOString()}>
              <p className="mb-2 text-sm font-semibold md:hidden">{formatNamed(m, { month: "long", year: "numeric" })}</p>
              <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-semibold uppercase text-muted" aria-hidden>
                {weekdays.map((w) => (
                  <span key={w}>{w}</span>
                ))}
              </div>
              <div className="mt-1 grid grid-cols-7 gap-1" role="group" aria-label={formatNamed(m, { month: "long", year: "numeric" })}>
                {monthGrid(m).map((d) => {
                  if (d.getMonth() !== m.getMonth()) return <span key={d.toISOString()} aria-hidden />;
                  const info = dayInfo(d, data.booked, { now: today, bookable: data.bookable });
                  const selectable = !!onSelectRange && (info.status === "available" || info.status === "partial");
                  const selected = inSelection(d);
                  const detail = info.status === "partial" ? ` (booked ${info.slices.map(sliceLabel).join(", ")})` : "";
                  const label = `${formatNamed(d, { weekday: "long", day: "numeric", month: "long" })}: ${STATUS_LABEL[info.status]}${detail}`;
                  return (
                    <button
                      key={d.toISOString()}
                      type="button"
                      disabled={!selectable}
                      onClick={() => pick(d)}
                      aria-label={label}
                      aria-pressed={onSelectRange ? selected : undefined}
                      title={label}
                      className={cn(
                        "relative grid aspect-square place-items-center rounded-lg border text-sm font-medium transition-colors disabled:cursor-default",
                        STATUS_CLASS[info.status],
                        selected && info.status !== "booked" && "border-primary !bg-primary !text-white !no-underline",
                        selected && info.status === "booked" && "!border-red-500 !bg-red-200 ring-2 ring-red-400 dark:!bg-red-500/40",
                        sameDay(d, today) && !selected && "ring-2 ring-primary/40",
                      )}
                    >
                      {d.getDate()}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}

      <ul className="flex flex-wrap gap-x-4 gap-y-2 text-xs text-muted" aria-label="Legend">
        <li className="flex items-center gap-1.5"><span className="h-3.5 w-3.5 rounded border border-emerald-300 bg-emerald-50 dark:bg-emerald-500/20" aria-hidden /> Available</li>
        <li className="flex items-center gap-1.5"><span className="h-3.5 w-3.5 rounded border border-amber-300 [background:linear-gradient(135deg,var(--wc-avail)_50%,var(--wc-partial)_50%)]" aria-hidden /> Partly booked (pickup/return day)</li>
        <li className="flex items-center gap-1.5"><span className="h-3.5 w-3.5 rounded border border-red-200 bg-red-50 dark:bg-red-500/20" aria-hidden /> <span className="line-through">Booked</span></li>
        {onSelectRange && <li className="flex items-center gap-1.5"><span className="h-3.5 w-3.5 rounded bg-primary" aria-hidden /> Your selection</li>}
        {onSelectRange && <li className="flex items-center gap-1.5"><span className="h-3.5 w-3.5 rounded border-2 border-red-500 bg-red-200" aria-hidden /> Selected but already booked</li>}
      </ul>
      {message && (
        <p className="text-sm text-muted" role="status">
          {message}
        </p>
      )}
    </div>
  );
}
