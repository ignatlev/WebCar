"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { CloudSun, Loader2, MapPin, Wind } from "lucide-react";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/badge";
import { DemoNotice } from "@/components/ui/misc";
import { cn } from "@/lib/cn";
import { formatDateTime, titleCase, formatNamed } from "@/lib/format";
import type { MapBranch, MapVehicle } from "./fleet-map";

const FleetMap = dynamic(() => import("./fleet-map"), {
  ssr: false,
  loading: () => (
    <div className="grid h-full place-items-center text-sm text-muted">
      <Loader2 className="h-5 w-5 animate-spin" aria-label="Loading map" />
    </div>
  ),
});

export type TrackedVehicle = MapVehicle & {
  rental: null | { id: string; code: string; customer: string; pickup: string; return: string; pickupAt: string; returnAt: string; days: number };
  positionUpdatedAt: string | null;
};

type Weather = { current: { temperature: number; windSpeed: number; label: string }; daily: { date: string; label: string; max: number; min: number; rainChance: number | null }[]; source: string };

export function TrackingView({ vehicles, branches }: { vehicles: TrackedVehicle[]; branches: MapBranch[] }) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [filter, setFilter] = useState("");
  const [branchId, setBranchId] = useState(branches[0]?.id ?? "");
  const [weather, setWeather] = useState<Weather | null>(null);
  const [weatherError, setWeatherError] = useState<string | null>(null);

  const shown = useMemo(() => (filter ? vehicles.filter((v) => v.status === filter) : vehicles), [vehicles, filter]);

  useEffect(() => {
    if (!branchId) return;
    let cancelled = false;
    fetch(`/api/weather?locationId=${encodeURIComponent(branchId)}`)
      .then(async (r) => {
        const body = await r.json();
        if (cancelled) return;
        if (r.ok) {
          setWeather(body);
          setWeatherError(null);
        } else {
          setWeather(null);
          setWeatherError(body.error ?? "Weather unavailable");
        }
      })
      .catch(() => !cancelled && setWeatherError("Weather unavailable"));
    return () => {
      cancelled = true;
    };
  }, [branchId]);

  return (
    <div className="space-y-6">
      <DemoNotice>
        Vehicle positions are <strong>demo data</strong>: no GPS/telematics hardware is connected. Parked cars are shown at their branch and rented cars at a simulated position near
        their pickup branch. The map tiles (OpenStreetMap) and the weather (Open-Meteo) are real, live data.
      </DemoNotice>
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <Card className="overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 p-4">
            <h2 className="font-bold">Fleet map</h2>
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter vehicles by status">
              {["", "AVAILABLE", "RESERVED", "RENTED", "MAINTENANCE"].map((s) => (
                <button key={s || "all"} type="button" aria-pressed={filter === s} onClick={() => setFilter(s)} className={cn("rounded-full px-3 py-1 text-xs font-medium", filter === s ? "bg-primary text-white" : "bg-card-muted text-ink hover:bg-primary-soft")}>
                  {s ? titleCase(s) : "All"}
                </button>
              ))}
            </div>
          </div>
          <div className="h-[420px] px-4 pb-4 sm:h-[520px]">
            <FleetMap vehicles={shown} branches={branches} selectedId={selectedId} onSelect={setSelectedId} />
          </div>
        </Card>

        <div className="space-y-6">
          <Card>
            <CardHeader
              title="Branch weather"
              description="Live forecast from Open-Meteo via the WebCar API"
              action={
                <select aria-label="Branch" value={branchId} onChange={(e) => setBranchId(e.target.value)} className="rounded-xl border border-line bg-card px-3 py-2 text-sm">
                  {branches.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              }
            />
            <CardBody>
              {weatherError ? (
                <p className="text-sm text-red-600">{weatherError}</p>
              ) : !weather ? (
                <p className="flex items-center gap-2 text-sm text-muted">
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> Loading weather…
                </p>
              ) : (
                <>
                  <div className="flex items-center gap-4">
                    <CloudSun className="h-10 w-10 text-primary" aria-hidden />
                    <div>
                      <p className="text-3xl font-bold">{Math.round(weather.current.temperature)}°C</p>
                      <p className="text-sm text-muted">
                        {weather.current.label} · <Wind className="inline h-3.5 w-3.5" aria-hidden /> {Math.round(weather.current.windSpeed)} km/h
                      </p>
                    </div>
                  </div>
                  <ul className="mt-4 grid grid-cols-4 gap-2 text-center text-xs sm:grid-cols-7 xl:grid-cols-4 2xl:grid-cols-7">
                    {weather.daily.map((d) => (
                      <li key={d.date} className="rounded-xl bg-card-muted p-2">
                        <p className="font-semibold">{formatNamed(new Date(d.date), { weekday: "short" })}</p>
                        <p className="mt-1">
                          {Math.round(d.max)}° / {Math.round(d.min)}°
                        </p>
                        <p className="text-muted">{d.rainChance ?? 0}% rain</p>
                      </li>
                    ))}
                  </ul>
                  <p className="mt-3 text-xs text-muted">Weather data by Open-Meteo.com (CC BY 4.0)</p>
                </>
              )}
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Vehicles" description={`${shown.length} shown`} />
            <ul className="max-h-[520px] divide-y divide-line overflow-y-auto px-2 pb-3">
              {shown.map((v) => (
                <li key={v.id}>
                  <button type="button" onClick={() => setSelectedId(v.id)} aria-pressed={selectedId === v.id} className={cn("w-full rounded-2xl px-3 py-3 text-left", selectedId === v.id ? "bg-primary-soft" : "hover:bg-card-muted")}>
                    <span className="flex items-center justify-between gap-2">
                      <span className="truncate font-semibold">{v.name}</span>
                      <StatusBadge status={v.status} />
                    </span>
                    {v.rental ? (
                      <span className="mt-1 block text-xs text-muted">
                        {v.rental.customer} · {v.rental.days} day rental
                        <br />
                        <MapPin className="inline h-3 w-3" aria-hidden /> {v.rental.pickup} → {v.rental.return} · due {formatDateTime(v.rental.returnAt)}
                      </span>
                    ) : (
                      <span className="mt-1 block text-xs text-muted">{v.detail}</span>
                    )}
                  </button>
                  {selectedId === v.id && v.rental && (
                    <Link href={`/reservations/${v.rental.id}`} className="mb-2 ml-3 inline-block text-xs font-semibold text-primary hover:underline">
                      Open rental {v.rental.code} →
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          </Card>
        </div>
      </div>
    </div>
  );
}
