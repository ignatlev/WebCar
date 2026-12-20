import type { Metadata } from "next";
import Link from "next/link";
import { CarFront } from "lucide-react";
import { listVehicles, vehicleFilterOptions } from "@/lib/services/vehicles";
import { VehicleCard } from "@/components/vehicles/vehicle-card";
import { EmptyState, Pagination } from "@/components/ui/misc";
import { HeroSearch } from "@/components/public/hero-search";
import { ConvertedPrice, CurrencyPicker } from "@/components/public/price-converter";
import { cn } from "@/lib/cn";
import { titleCase } from "@/lib/format";
import { hrefWith, oneOf, pageOf, str } from "@/lib/search-params";
import { FUEL_TYPES, TRANSMISSIONS, VEHICLE_CATEGORIES } from "@/lib/validation";

const CATEGORY_COPY: Record<string, string> = {
  ECONOMY: "Economy cars",
  COMPACT: "Compact cars",
  SEDAN: "Saloon cars",
  SUV: "SUVs",
  LUXURY: "Luxury cars",
  SPORTS: "Sports cars",
  VAN: "Vans",
  ELECTRIC: "Electric cars",
};

export async function generateMetadata({ searchParams }: PageProps<"/cars">): Promise<Metadata> {
  const category = oneOf(str(await searchParams, "category"), VEHICLE_CATEGORIES);
  const name = category ? CATEGORY_COPY[category] : "Cars";
  return {
    title: `${name} for rent in Rīga, Jūrmala & Liepāja`,
    description: `Compare ${name.toLowerCase()} available to rent from WebCar. See daily prices, specifications and live availability, then book online.`,
    alternates: { canonical: category ? `/cars?category=${category}` : "/cars" },
  };
}

export default async function CarsPage({ searchParams }: PageProps<"/cars">) {
  const sp = await searchParams;
  const page = pageOf(sp);
  const category = oneOf(str(sp, "category"), VEHICLE_CATEGORIES);
  const from = str(sp, "from");
  const to = str(sp, "to");
  const fromDate = from ? new Date(`${from}T10:00`) : undefined;
  const toDate = to ? new Date(`${to}T10:00`) : undefined;
  const datesValid = !!fromDate && !!toDate && !Number.isNaN(fromDate.getTime()) && !Number.isNaN(toDate.getTime()) && toDate > fromDate;

  const [{ items, total, pageCount }, options] = await Promise.all([
    listVehicles(
      {
        category,
        fuelType: oneOf(str(sp, "fuel"), FUEL_TYPES),
        transmission: oneOf(str(sp, "transmission"), TRANSMISSIONS),
        locationId: str(sp, "location") || undefined,
        sort: str(sp, "sort") || "price-asc",
        ...(datesValid ? { availableFrom: fromDate, availableTo: toDate } : {}),
      },
      page,
      12,
    ),
    vehicleFilterOptions(),
  ]);
  const visible = items.filter((v) => !["MAINTENANCE", "UNAVAILABLE"].includes(v.status));
  const heading = category ? CATEGORY_COPY[category] : "All cars";
  const chip = (active: boolean) => cn("whitespace-nowrap rounded-full px-4 py-2 text-sm font-medium", active ? "bg-primary text-white" : "bg-card text-ink hover:bg-primary-soft");
  const bookQuery = datesValid ? `&pickupAt=${encodeURIComponent(`${from}T10:00`)}&returnAt=${encodeURIComponent(`${to}T10:00`)}` : "";

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      <nav aria-label="Breadcrumb" className="mb-4 text-sm text-muted">
        <Link href="/" className="hover:text-primary">
          Home
        </Link>{" "}
        / <span aria-current="page">{heading}</span>
      </nav>
      <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">{heading} for rent</h1>
      <p className="mt-2 text-muted">
        {datesValid ? `${total} car${total === 1 ? "" : "s"} available from ${from} to ${to}.` : `${total} car${total === 1 ? "" : "s"} in our fleet. Choose dates to see live availability.`}
      </p>

      <div className="my-6">
        <HeroSearch locations={options.locations} initial={{ location: str(sp, "location"), from: from || undefined, to: to || undefined }} />
      </div>

      <nav aria-label="Car categories" className="mb-4 flex gap-2 overflow-x-auto pb-1">
        <Link href={hrefWith("/cars", sp, { category: undefined, page: undefined })} className={chip(!category)}>
          All
        </Link>
        {VEHICLE_CATEGORIES.map((c) => (
          <Link key={c} href={hrefWith("/cars", sp, { category: c, page: undefined })} className={chip(category === c)}>
            {titleCase(c)}
          </Link>
        ))}
      </nav>

      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <form className="flex flex-wrap gap-2" action="/cars">
          {category && <input type="hidden" name="category" value={category} />}
          {datesValid && (
            <>
              <input type="hidden" name="from" value={from} />
              <input type="hidden" name="to" value={to} />
            </>
          )}
          <label className="sr-only" htmlFor="fuel">
            Fuel type
          </label>
          <select id="fuel" name="fuel" defaultValue={str(sp, "fuel")} className="rounded-xl border border-line bg-card px-3 py-2 text-sm">
            <option value="">Any fuel</option>
            {FUEL_TYPES.map((f) => (
              <option key={f} value={f}>
                {titleCase(f)}
              </option>
            ))}
          </select>
          <label className="sr-only" htmlFor="transmission">
            Gearbox
          </label>
          <select id="transmission" name="transmission" defaultValue={str(sp, "transmission")} className="rounded-xl border border-line bg-card px-3 py-2 text-sm">
            <option value="">Any gearbox</option>
            {TRANSMISSIONS.map((f) => (
              <option key={f} value={f}>
                {titleCase(f)}
              </option>
            ))}
          </select>
          <label className="sr-only" htmlFor="sort">
            Sort
          </label>
          <select id="sort" name="sort" defaultValue={str(sp, "sort") || "price-asc"} className="rounded-xl border border-line bg-card px-3 py-2 text-sm">
            <option value="price-asc">Price: low to high</option>
            <option value="price-desc">Price: high to low</option>
            <option value="year">Newest models</option>
          </select>
          <button type="submit" className="rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-white hover:bg-primary-hover">
            Apply
          </button>
        </form>
        <CurrencyPicker />
      </div>

      {visible.length === 0 ? (
        <EmptyState icon={<CarFront className="h-6 w-6" />} title="No cars match your search" description="Try other dates, another branch or fewer filters." />
      ) : (
        <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {visible.map((v) => (
            <li key={v.id} className="flex flex-col">
              <VehicleCard v={v} href={`/cars/${v.slug}`} showStatus={false} headingLevel="h2" />
              <div className="mt-2 flex items-center justify-between px-2">
                <ConvertedPrice cents={v.dailyRate} />
                <Link href={`/portal/book?vehicle=${v.slug}${bookQuery}`} className="ml-auto text-sm font-semibold text-primary hover:underline">
                  Book {v.brand} {v.model} →
                </Link>
              </div>
            </li>
          ))}
        </ul>
      )}
      <Pagination page={page} pageCount={pageCount} makeHref={(p) => hrefWith("/cars", sp, { page: p })} />
    </div>
  );
}
