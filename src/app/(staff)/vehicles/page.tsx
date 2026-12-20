import type { Metadata } from "next";
import Link from "next/link";
import { CarFront, Plus } from "lucide-react";
import { requireStaff } from "@/lib/auth/session";
import { can } from "@/lib/auth/permissions";
import { listVehicles, vehicleFilterOptions, VEHICLE_SORTS } from "@/lib/services/vehicles";
import { refreshFleetStatuses } from "@/lib/services/reservations";
import { Card } from "@/components/ui/card";
import { LinkButton } from "@/components/ui/button";
import { StatusBadge } from "@/components/ui/badge";
import { EmptyState, PageHeader, Pagination, tableClass as t } from "@/components/ui/misc";
import { ListFilters } from "@/components/ui/list-filters";
import { VehiclePhoto } from "@/components/vehicles/vehicle-photo";
import { formatMoney, titleCase, formatKm } from "@/lib/format";
import { hrefWith, oneOf, pageOf, str } from "@/lib/search-params";
import { VEHICLE_CATEGORIES, VEHICLE_STATUSES } from "@/lib/validation";

export const metadata: Metadata = { title: "Vehicles" };

export default async function VehiclesPage({ searchParams }: PageProps<"/vehicles">) {
  const user = await requireStaff("vehicles:view");
  const sp = await searchParams;
  await refreshFleetStatuses();
  const page = pageOf(sp);
  const [{ items, total, pageCount }, options] = await Promise.all([
    listVehicles(
      {
        q: str(sp, "q") || undefined,
        brand: str(sp, "brand") || undefined,
        category: oneOf(str(sp, "category"), VEHICLE_CATEGORIES),
        status: oneOf(str(sp, "status"), VEHICLE_STATUSES),
        sort: str(sp, "sort") || "brand",
      },
      page,
      10,
    ),
    vehicleFilterOptions(),
  ]);

  return (
    <>
      <PageHeader
        title="Vehicles"
        description="Manage your fleet inventory, pricing and availability."
        actions={can(user.role, "vehicles:write") && <LinkButton href="/vehicles/new" icon={<Plus className="h-4 w-4" />}>Add vehicle</LinkButton>}
      />
      <Card>
        <ListFilters
          searchPlaceholder="Search brand, model, registration or VIN"
          selects={[
            { name: "brand", label: "Brands", options: options.brands.map((b) => ({ value: b, label: b })) },
            { name: "category", label: "Categories", options: VEHICLE_CATEGORIES.map((c) => ({ value: c, label: titleCase(c) })) },
            { name: "status", label: "Statuses", options: VEHICLE_STATUSES.map((c) => ({ value: c, label: titleCase(c) })) },
            { name: "sort", label: "Sort", allLabel: "Sort: Brand A–Z", options: Object.entries(VEHICLE_SORTS).filter(([k]) => k !== "brand").map(([k, v]) => ({ value: k, label: v.label })) },
          ]}
        />
        {items.length === 0 ? (
          <EmptyState icon={<CarFront className="h-6 w-6" />} title="No vehicles found" description="Try a different search or clear the filters." />
        ) : (
          <div className={t.wrap}>
            <table className={t.table}>
              <caption className="sr-only">Fleet vehicles</caption>
              <thead>
                <tr>
                  <th scope="col" className={t.th}>Vehicle</th>
                  <th scope="col" className={t.th}>Registration</th>
                  <th scope="col" className={t.th}>Category</th>
                  <th scope="col" className={t.th}>Specs</th>
                  <th scope="col" className={t.th}>Location</th>
                  <th scope="col" className={`${t.th} text-right`}>Daily rate</th>
                  <th scope="col" className={t.th}>Status</th>
                </tr>
              </thead>
              <tbody>
                {items.map((v) => (
                  <tr key={v.id} className={t.tr}>
                    <td className={t.td}>
                      <Link href={`/vehicles/${v.id}`} className="flex items-center gap-3 font-semibold hover:text-primary">
                        <span className="relative h-11 w-16 shrink-0 overflow-hidden rounded-lg bg-card-muted">
                          {v.imageUrl && <VehiclePhoto src={v.imageUrl} alt="" fill sizes="64px" className="object-cover" />}
                        </span>
                        <span>
                          {v.brand} {v.model}
                          <span className="block text-xs font-normal text-muted">{v.year} · {v.color}</span>
                        </span>
                      </Link>
                    </td>
                    <td className={`${t.td} font-mono text-xs`}>{v.registrationNumber}</td>
                    <td className={t.td}>{titleCase(v.category)}</td>
                    <td className={`${t.td} text-muted`}>
                      {titleCase(v.fuelType)} · {v.transmission === "AUTOMATIC" ? "Auto" : "Manual"} · {formatKm(v.odometerKm)}
                    </td>
                    <td className={t.td}>{v.location?.name ?? "—"}</td>
                    <td className={`${t.td} text-right font-semibold`}>{formatMoney(v.dailyRate)}</td>
                    <td className={t.td}>
                      <StatusBadge status={v.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <Pagination page={page} pageCount={pageCount} total={total} makeHref={(p) => hrefWith("/vehicles", sp, { page: p })} />
      </Card>
    </>
  );
}
