"use client";

import { useState } from "react";
import { LinkButton } from "@/components/ui/button";
import { AvailabilityCalendar } from "@/components/reservations/availability-calendar";
import { formatDate, formatMoney, toDateTimeLocal } from "@/lib/format";

export function CarAvailability({ vehicleId, slug, dailyRate, bookable }: { vehicleId: string; slug: string; dailyRate: number; bookable: boolean }) {
  const [range, setRange] = useState<{ start: Date; end: Date } | null>(null);

  let pickupAt: Date | null = null;
  let returnAt: Date | null = null;
  if (range) {
    pickupAt = new Date(range.start);
    pickupAt.setHours(10, 0, 0, 0);
    returnAt = new Date(range.end);
    returnAt.setHours(10, 0, 0, 0);
    if (returnAt <= pickupAt) returnAt.setDate(returnAt.getDate() + 1);
  }
  const days = pickupAt && returnAt ? Math.round((returnAt.getTime() - pickupAt.getTime()) / 86_400_000) : 0;
  const href = pickupAt && returnAt ? `/portal/book?${new URLSearchParams({ vehicle: slug, pickupAt: toDateTimeLocal(pickupAt), returnAt: toDateTimeLocal(returnAt) })}` : `/portal/book?vehicle=${slug}`;

  return (
    <div className="space-y-5">
      <AvailabilityCalendar
        vehicleId={vehicleId}
        selectedStart={pickupAt}
        selectedEnd={returnAt}
        onSelectRange={bookable ? (start, end) => setRange({ start, end }) : undefined}
      />
      {bookable && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-card-muted p-4">
          <p className="text-sm" aria-live="polite">
            {pickupAt && returnAt ? (
              <>
                <span className="font-semibold">
                  {formatDate(pickupAt)} → {formatDate(returnAt)}
                </span>{" "}
                · {days} day{days > 1 ? "s" : ""} · from <span className="font-semibold">{formatMoney(dailyRate * days)}</span>
              </>
            ) : (
              <span className="text-muted">Select a pickup day and a return day in the calendar.</span>
            )}
          </p>
          <LinkButton href={href}>{pickupAt ? "Book these dates" : "Book this car"}</LinkButton>
        </div>
      )}
    </div>
  );
}
