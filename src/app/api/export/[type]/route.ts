import { db } from "@/lib/db";
import { ApiError, apiUser, handle } from "@/lib/api";
import { toCsv } from "@/lib/csv";
import type { Permission } from "@/lib/auth/permissions";

const euros = (cents: number) => (cents / 100).toFixed(2);
const iso = (d: Date | null) => (d ? d.toISOString() : "");

const EXPORTS: Record<string, { permission: Permission; build: () => Promise<string> }> = {
  vehicles: {
    permission: "vehicles:view",
    build: async () => {
      const rows = await db.vehicle.findMany({ include: { location: true }, orderBy: [{ brand: "asc" }, { model: "asc" }] });
      return toCsv(
        ["Brand", "Model", "Year", "Registration", "VIN", "Category", "Fuel", "Transmission", "Colour", "Odometer (km)", "Daily rate (EUR)", "Status", "Location"],
        rows.map((v) => [v.brand, v.model, v.year, v.registrationNumber, v.vin, v.category, v.fuelType, v.transmission, v.color, v.odometerKm, euros(v.dailyRate), v.status, v.location?.name ?? ""]),
      );
    },
  },
  reservations: {
    permission: "reservations:view",
    build: async () => {
      const rows = await db.reservation.findMany({ include: { customer: true, vehicle: true }, orderBy: { pickupAt: "desc" } });
      return toCsv(
        ["Code", "Status", "Customer", "Vehicle", "Pickup", "Return", "Days", "Base (EUR)", "Extras (EUR)", "Discount (EUR)", "Charges (EUR)", "Total (EUR)"],
        rows.map((r) => [r.code, r.status, `${r.customer.firstName} ${r.customer.lastName}`, `${r.vehicle.brand} ${r.vehicle.model}`, iso(r.pickupAt), iso(r.returnAt), r.days, euros(r.baseAmount), euros(r.extrasAmount), euros(r.discountAmount), euros(r.chargesAmount), euros(r.totalAmount)]),
      );
    },
  },
  transactions: {
    permission: "transactions:view",
    build: async () => {
      const rows = await db.transaction.findMany({ include: { reservation: true, customer: true }, orderBy: { createdAt: "desc" } });
      return toCsv(
        ["Reference", "Reservation", "Customer", "Type", "Method", "Amount (EUR)", "Status", "Date", "Simulated"],
        rows.map((t) => [t.reference, t.reservation.code, `${t.customer.firstName} ${t.customer.lastName}`, t.type, t.method, euros(t.amount), t.status, iso(t.processedAt ?? t.createdAt), t.isSimulated ? "yes" : "no"]),
      );
    },
  },
  customers: {
    permission: "customers:view",
    build: async () => {
      const rows = await db.customer.findMany({ orderBy: { lastName: "asc" } });
      return toCsv(
        ["First name", "Last name", "Email", "Phone", "City", "Status", "Registered"],
        rows.map((c) => [c.firstName, c.lastName, c.email, c.phone, c.city, c.status, iso(c.createdAt)]),
      );
    },
  },
};

export const GET = handle<RouteContext<"/api/export/[type]">>(async (_req, ctx) => {
  const { type } = await ctx.params;
  const spec = EXPORTS[type];
  if (!spec) throw new ApiError(404, "Unknown export type.");
  await apiUser(spec.permission);
  const csv = await spec.build();
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="webcar-${type}-${new Date().toISOString().slice(0, 10)}.csv"`,
      "Cache-Control": "no-store",
    },
  });
});
