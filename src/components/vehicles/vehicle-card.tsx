import Link from "next/link";
import { CarFront } from "lucide-react";
import { VehiclePhoto } from "./vehicle-photo";
import { StatusBadge } from "@/components/ui/badge";
import { formatMoney, titleCase } from "@/lib/format";

export type VehicleCardData = {
  id: string;
  slug: string;
  brand: string;
  model: string;
  year: number;
  fuelType: string;
  transmission: string;
  color: string;
  dailyRate: number;
  imageUrl: string | null;
  status: string;
};

const AVAILABILITY: Record<string, { label: string; dot: string }> = {
  AVAILABLE: { label: "Available now", dot: "bg-emerald-500" },
  RESERVED: { label: "Booked soon · check dates", dot: "bg-amber-500" },
  RENTED: { label: "On rent · check dates", dot: "bg-amber-500" },
  MAINTENANCE: { label: "In maintenance", dot: "bg-red-500" },
  UNAVAILABLE: { label: "Not available", dot: "bg-red-500" },
};

export function VehicleCard({ v, href, showStatus = true, action, headingLevel = "h3" }: { v: VehicleCardData; href: string; showStatus?: boolean; action?: React.ReactNode; headingLevel?: "h2" | "h3" }) {
  const Heading = headingLevel;
  return (
    <article className="group relative flex flex-col overflow-hidden rounded-3xl border border-line/70 bg-card-muted transition-shadow hover:shadow-card">
      <div className="relative aspect-[16/10] overflow-hidden bg-card-muted">
        {v.imageUrl ? (
          <VehiclePhoto
            src={v.imageUrl}
            alt={`${v.color} ${v.brand} ${v.model} (${v.year})`}
            fill
            sizes="(max-width: 640px) 100vw, (max-width: 1280px) 50vw, 33vw"
            className="object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          />
        ) : (
          <div className="grid h-full place-items-center text-muted">
            <CarFront className="h-12 w-12" aria-hidden />
          </div>
        )}
        {showStatus && (
          <div className="absolute left-3 top-3">
            <StatusBadge status={v.status} className="bg-card/95 backdrop-blur" />
          </div>
        )}
      </div>
      <div className="flex flex-1 flex-col p-4 sm:p-5">
        <div className="flex items-start justify-between gap-2">
          <Heading className="text-base font-bold text-ink">
            <Link href={href} className="after:absolute after:inset-0 focus-visible:outline-none">
              {v.brand} {v.model}
            </Link>
          </Heading>
          {action && <div className="relative z-10">{action}</div>}
        </div>
        <dl className="mt-3 grid grid-cols-3 gap-2 text-sm">
          <div>
            <dt className="text-muted">Fuel</dt>
            <dd className="font-medium text-ink">{titleCase(v.fuelType)}</dd>
          </div>
          <div>
            <dt className="text-muted">Gearbox</dt>
            <dd className="font-medium text-ink">{v.transmission === "AUTOMATIC" ? "Auto" : "Manual"}</dd>
          </div>
          <div>
            <dt className="text-muted">Colour</dt>
            <dd className="truncate font-medium text-ink">{v.color}</dd>
          </div>
        </dl>
        <div className="mt-auto flex flex-wrap items-end justify-between gap-2 pt-4">
          <p className="text-lg font-bold text-primary">
            {formatMoney(v.dailyRate)}
            <span className="text-sm font-medium text-muted"> / day</span>
          </p>
          {!showStatus && AVAILABILITY[v.status] && (
            <p className="flex items-center gap-1.5 text-xs font-medium text-muted">
              <span className={`h-2 w-2 rounded-full ${AVAILABILITY[v.status].dot}`} aria-hidden />
              {AVAILABILITY[v.status].label}
            </p>
          )}
        </div>
      </div>
    </article>
  );
}
