import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { Check, Fuel, Gauge, Settings2, Users } from "lucide-react";
import { db } from "@/lib/db";
import { LinkButton } from "@/components/ui/button";
import { VehiclePhoto } from "@/components/vehicles/vehicle-photo";
import { VehicleCard } from "@/components/vehicles/vehicle-card";
import { CarAvailability } from "@/components/reservations/car-availability";
import { ConvertedPrice, CurrencyPicker } from "@/components/public/price-converter";
import { EXTRAS } from "@/lib/pricing";
import { formatMoney, titleCase, formatKm, CURRENCY } from "@/lib/format";
import { siteUrl } from "@/lib/site";

const getVehicle = cache((slug: string) =>
  db.vehicle.findFirst({ where: { slug, status: { notIn: ["UNAVAILABLE"] } }, include: { location: true } }),
);

export async function generateMetadata({ params }: PageProps<"/cars/[slug]">): Promise<Metadata> {
  const v = await getVehicle((await params).slug);
  if (!v) return { title: "Car not found", robots: { index: false } };
  const title = `${v.brand} ${v.model} ${v.year} rental from ${formatMoney(v.dailyRate)}/day`;
  const description = `Rent a ${v.color.toLowerCase()} ${v.brand} ${v.model} (${titleCase(v.fuelType).toLowerCase()}, ${v.transmission.toLowerCase()}, ${v.seats} seats) from WebCar${v.location ? ` ${v.location.name}` : ""}. ${v.description}`.slice(0, 160);
  return {
    title,
    description,
    alternates: { canonical: `/cars/${v.slug}` },
    openGraph: { title, description, url: `/cars/${v.slug}`, type: "website", images: v.imageUrl ? [{ url: v.imageUrl, alt: `${v.brand} ${v.model}` }] : [] },
  };
}

export default async function CarDetailPage({ params }: PageProps<"/cars/[slug]">) {
  const v = await getVehicle((await params).slug);
  if (!v) notFound();
  const similar = await db.vehicle.findMany({ where: { category: v.category, id: { not: v.id }, status: { notIn: ["MAINTENANCE", "UNAVAILABLE"] } }, take: 3 });
  const bookable = v.status !== "MAINTENANCE";

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Car",
    name: `${v.brand} ${v.model}`,
    brand: { "@type": "Brand", name: v.brand },
    model: v.model,
    vehicleModelDate: String(v.year),
    color: v.color,
    fuelType: titleCase(v.fuelType),
    vehicleTransmission: titleCase(v.transmission),
    seatingCapacity: v.seats,
    image: v.imageUrl ?? undefined,
    url: `${siteUrl()}/cars/${v.slug}`,
    offers: { "@type": "Offer", priceCurrency: CURRENCY, price: (v.dailyRate / 100).toFixed(2), unitText: "DAY", availability: bookable ? "https://schema.org/InStock" : "https://schema.org/OutOfStock" },
  };

  const specs = [
    { icon: Fuel, label: "Fuel", value: titleCase(v.fuelType) },
    { icon: Settings2, label: "Gearbox", value: titleCase(v.transmission) },
    { icon: Users, label: "Seats", value: String(v.seats) },
    { icon: Gauge, label: "Odometer", value: formatKm(v.odometerKm) },
  ];

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <nav aria-label="Breadcrumb" className="mb-4 text-sm text-muted">
        <Link href="/" className="hover:text-primary">
          Home
        </Link>{" "}
        /{" "}
        <Link href={`/cars?category=${v.category}`} className="hover:text-primary">
          {titleCase(v.category)}
        </Link>{" "}
        / <span aria-current="page">{v.brand} {v.model}</span>
      </nav>

      <article className="grid gap-8 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <div className="relative aspect-[16/10] overflow-hidden rounded-[2rem] bg-card-muted">
          {v.imageUrl && <VehiclePhoto src={v.imageUrl} alt={`${v.color} ${v.brand} ${v.model} ${v.year}`} fill priority sizes="(max-width: 1024px) 100vw, 60vw" className="object-cover" />}
        </div>
        <div>
          <p className="text-sm font-semibold uppercase tracking-wide text-primary">{titleCase(v.category)}</p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight sm:text-4xl">
            {v.brand} {v.model} <span className="text-muted">{v.year}</span>
          </h1>
          <p className="mt-4 text-muted">{v.description}</p>
          <ul className="mt-6 grid grid-cols-2 gap-3">
            {specs.map((s) => (
              <li key={s.label} className="flex items-center gap-3 rounded-2xl border border-line bg-card p-3">
                <s.icon className="h-5 w-5 text-primary" aria-hidden />
                <span>
                  <span className="block text-xs text-muted">{s.label}</span>
                  <span className="font-semibold">{s.value}</span>
                </span>
              </li>
            ))}
          </ul>
          <div className="mt-6 rounded-3xl border border-line bg-card p-5">
            <p className="text-3xl font-bold text-primary">
              {formatMoney(v.dailyRate)}
              <span className="text-base font-medium text-muted"> / day</span>
            </p>
            <ConvertedPrice cents={v.dailyRate} />
            {v.location && <p className="mt-2 text-sm text-muted">Collect from WebCar {v.location.name}, {v.location.city}</p>}
            {bookable ? (
              <LinkButton href={`/portal/book?vehicle=${v.slug}`} size="lg" className="mt-4 w-full">
                Check dates &amp; book
              </LinkButton>
            ) : (
              <p className="mt-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">This car is in for maintenance and cannot be booked right now.</p>
            )}
            <div className="mt-4">
              <CurrencyPicker />
            </div>
          </div>
          <section aria-labelledby="extras" className="mt-6">
            <h2 id="extras" className="font-semibold">
              Optional extras
            </h2>
            <ul className="mt-2 space-y-1 text-sm text-muted">
              {Object.values(EXTRAS).map((e) => (
                <li key={e.label} className="flex items-center gap-2">
                  <Check className="h-4 w-4 text-primary" aria-hidden /> {e.label}: {formatMoney(e.perDay)}/day
                </li>
              ))}
            </ul>
          </section>
        </div>
      </article>

      <section aria-labelledby="availability" className="mt-12 rounded-[2rem] border border-line bg-card p-5 shadow-card sm:p-8">
        <h2 id="availability" className="text-2xl font-bold">
          Availability
        </h2>
        <p className="mb-6 mt-1 text-muted">Live from our booking system. Choose your pickup and return days to start a booking.</p>
        <CarAvailability vehicleId={v.id} slug={v.slug} dailyRate={v.dailyRate} bookable={bookable} />
      </section>

      {similar.length > 0 && (
        <section aria-labelledby="similar" className="mt-14">
          <h2 id="similar" className="mb-5 text-2xl font-bold">
            Similar {titleCase(v.category).toLowerCase()} cars
          </h2>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {similar.map((s) => (
              <VehicleCard key={s.id} v={s} href={`/cars/${s.slug}`} showStatus={false} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
