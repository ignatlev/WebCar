import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { BadgeCheck, CalendarCheck, CarFront, MapPin, ShieldCheck } from "lucide-react";
import { db } from "@/lib/db";
import { LinkButton } from "@/components/ui/button";
import { VehicleCard } from "@/components/vehicles/vehicle-card";
import { HeroSearch } from "@/components/public/hero-search";
import { COUNTRY_CODE, formatMoney } from "@/lib/format";
import { siteUrl } from "@/lib/site";

export const metadata: Metadata = {
  title: { absolute: "WebCar — Car Rental in Rīga, Jūrmala & Liepāja | Book Online" },
  description: "Rent economy, family, electric and luxury cars from WebCar branches at Rīga Central Station, Rīga International Airport, Rīga Imanta, Jūrmala and Liepāja. Clear daily prices in euro, free cancellation before pickup.",
  alternates: { canonical: "/" },
  openGraph: {
    title: "WebCar — Car Rental in Rīga, Jūrmala & Liepāja",
    description: "Book a car online in minutes from five branches across Latvia, including Rīga Airport.",
    url: "/",
    images: [{ url: "https://images.unsplash.com/photo-1555215695-3004980ad54e?auto=format&fit=crop&w=1200&h=630&q=80", width: 1200, height: 630, alt: "WebCar rental car" }],
  },
};

export default async function HomePage() {
  const [featured, locations, count, minRate] = await Promise.all([
    db.vehicle.findMany({ where: { status: { notIn: ["MAINTENANCE", "UNAVAILABLE"] } }, orderBy: { dailyRate: "asc" }, take: 6 }),
    db.location.findMany({ where: { isActive: true }, orderBy: { name: "asc" } }),
    db.vehicle.count({ where: { status: { notIn: ["MAINTENANCE", "UNAVAILABLE"] } } }),
    db.vehicle.aggregate({ _min: { dailyRate: true } }),
  ]);

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "AutoRental",
    name: "WebCar",
    url: siteUrl(),
    priceRange: `From ${formatMoney(minRate._min.dailyRate ?? 0)} per day`,
    department: locations.map((l) => ({
      "@type": "AutoRental",
      name: `WebCar ${l.name}`,
      address: { "@type": "PostalAddress", streetAddress: l.address, addressLocality: l.city, postalCode: l.postcode, addressCountry: COUNTRY_CODE },
      geo: { "@type": "GeoCoordinates", latitude: l.latitude, longitude: l.longitude },
      telephone: l.phone,
    })),
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <section className="relative overflow-hidden">
        <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 py-12 sm:px-6 lg:grid-cols-2 lg:py-20">
          <div>
            <p className="mb-3 inline-flex items-center gap-2 rounded-full bg-primary-soft px-3 py-1 text-sm font-medium text-primary">
              <BadgeCheck className="h-4 w-4" aria-hidden /> {count} cars across {locations.length} branches
            </p>
            <h1 className="text-4xl font-bold leading-tight tracking-tight sm:text-5xl">
              Car rental in Rīga, Jūrmala &amp; Liepāja, <span className="text-primary">booked in minutes</span>
            </h1>
            <p className="mt-4 max-w-xl text-lg text-muted">From a city-friendly Fiat 500 to a weekend in a Porsche 911. Transparent daily prices, live availability and free cancellation before pickup.</p>
            <div className="mt-6 flex flex-wrap gap-3">
              <LinkButton href="/cars" size="lg">
                Browse all cars
              </LinkButton>
              <LinkButton href="/register" size="lg" variant="outline">
                Create free account
              </LinkButton>
            </div>
          </div>
          <div className="relative aspect-[4/3] overflow-hidden rounded-[2rem] shadow-2xl shadow-primary/20">
            <Image src="https://images.unsplash.com/photo-1503376780353-7e6692767b70?auto=format&fit=crop&w=1400&q=80" alt="Black Porsche 911 driving on an open road" fill priority sizes="(max-width: 1024px) 100vw, 50vw" className="object-cover" />
          </div>
        </div>
        <div className="mx-auto max-w-7xl px-4 pb-6 sm:px-6">
          <HeroSearch locations={locations.map((l) => ({ id: l.id, name: l.name }))} />
        </div>
      </section>

      <section aria-labelledby="featured" className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 id="featured" className="text-2xl font-bold sm:text-3xl">
              Popular cars
            </h2>
            <p className="mt-1 text-muted">Great value for everyday trips.</p>
          </div>
          <Link href="/cars" className="font-semibold text-primary hover:underline">
            See all {count} cars →
          </Link>
        </div>
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {featured.map((v) => (
            <VehicleCard key={v.id} v={v} href={`/cars/${v.slug}`} showStatus={false} />
          ))}
        </div>
      </section>

      <section id="how-it-works" aria-labelledby="how" className="bg-card py-14">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <h2 id="how" className="text-2xl font-bold sm:text-3xl">
            How it works
          </h2>
          <ol className="mt-8 grid gap-6 md:grid-cols-3">
            {[
              { icon: CarFront, title: "Choose your car", text: "Filter by size, fuel and gearbox and see the full price before you book." },
              { icon: CalendarCheck, title: "Pick dates & branch", text: "Live availability means the car you book is the car you get. No double bookings." },
              { icon: ShieldCheck, title: "Collect and drive", text: "Show your licence at the branch, get the keys and go. Manage everything online." },
            ].map((s, i) => (
              <li key={s.title} className="rounded-3xl border border-line p-6">
                <s.icon className="h-8 w-8 text-primary" aria-hidden />
                <h3 className="mt-4 text-lg font-semibold">
                  {i + 1}. {s.title}
                </h3>
                <p className="mt-2 text-muted">{s.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section id="locations" aria-labelledby="loc" className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
        <h2 id="loc" className="text-2xl font-bold sm:text-3xl">
          Our branches
        </h2>
        <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {locations.map((l) => (
            <li key={l.id} className="rounded-3xl border border-line bg-card p-5">
              <h3 className="flex items-center gap-2 font-semibold">
                <MapPin className="h-5 w-5 text-primary" aria-hidden /> WebCar {l.name}
              </h3>
              <address className="mt-2 not-italic text-sm text-muted">
                {l.address}, {l.city} {l.postcode}
                {l.phone && <span className="block">{l.phone}</span>}
              </address>
              <Link href={`/cars?location=${l.id}`} className="mt-3 inline-block text-sm font-semibold text-primary hover:underline">
                Cars at this branch →
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
