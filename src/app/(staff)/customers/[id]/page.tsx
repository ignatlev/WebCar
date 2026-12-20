import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, CalendarPlus, Mail, MapPin, Pencil, Phone } from "lucide-react";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/auth/session";
import { can } from "@/lib/auth/permissions";
import { spendByCustomer } from "@/lib/services/customers";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { LinkButton } from "@/components/ui/button";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { EmptyState, StatCard, tableClass as t } from "@/components/ui/misc";
import { Avatar } from "@/components/customers/avatar";
import { formatDate, formatDateTime, formatMoney } from "@/lib/format";
import { DeleteCustomerButton } from "./delete-customer-button";
import { ClipboardList, CircleDollarSign, KeyRound } from "lucide-react";

export const metadata: Metadata = { title: "Customer profile" };

export default async function CustomerDetailPage({ params }: PageProps<"/customers/[id]">) {
  const user = await requireStaff("customers:view");
  const { id } = await params;
  const customer = await db.customer.findUnique({
    where: { id },
    include: {
      user: { select: { email: true, lastLoginAt: true } },
      reservations: { orderBy: { pickupAt: "desc" }, include: { vehicle: { select: { id: true, brand: true, model: true } } } },
    },
  });
  if (!customer) notFound();

  const spent = (await spendByCustomer([id])).get(id) ?? 0;
  const active = customer.reservations.filter((r) => r.status === "ACTIVE").length;
  const licenceExpired = customer.licenseExpiry < new Date();

  return (
    <>
      <Link href="/customers" className="mb-4 inline-flex items-center gap-1 text-sm text-muted hover:text-ink">
        <ArrowLeft className="h-4 w-4" aria-hidden /> All customers
      </Link>

      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <Avatar first={customer.firstName} last={customer.lastName} size="lg" />
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-bold sm:text-3xl">
                {customer.firstName} {customer.lastName}
              </h1>
              <StatusBadge status={customer.status} />
              {customer.user && <Badge tone="purple">Portal account</Badge>}
            </div>
            <p className="mt-1 text-sm text-muted">Customer since {formatDate(customer.createdAt)}</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {can(user.role, "reservations:write") && customer.status !== "BLOCKED" && (
            <LinkButton href={`/reservations/new?customerId=${customer.id}`} icon={<CalendarPlus className="h-4 w-4" />}>
              New reservation
            </LinkButton>
          )}
          {can(user.role, "customers:write") && (
            <LinkButton href={`/customers/${customer.id}/edit`} variant="outline" icon={<Pencil className="h-4 w-4" />}>
              Edit
            </LinkButton>
          )}
          {can(user.role, "customers:delete") && <DeleteCustomerButton id={customer.id} name={`${customer.firstName} ${customer.lastName}`} />}
        </div>
      </div>

      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <StatCard label="Reservations" value={customer.reservations.filter((r) => r.status !== "CANCELLED").length} icon={<ClipboardList className="h-5 w-5" />} />
        <StatCard label="Active rentals" value={active} icon={<KeyRound className="h-5 w-5" />} tone="blue" />
        <StatCard label="Total spent" value={formatMoney(spent)} icon={<CircleDollarSign className="h-5 w-5" />} tone="green" hint="Net of refunds (simulated payments)" />
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
        <Card>
          <CardHeader title="Contact & licence" />
          <CardBody className="space-y-4 text-sm">
            <p className="flex items-center gap-2">
              <Mail className="h-4 w-4 text-muted" aria-hidden />
              <a href={`mailto:${customer.email}`} className="hover:text-primary">
                {customer.email}
              </a>
            </p>
            <p className="flex items-center gap-2">
              <Phone className="h-4 w-4 text-muted" aria-hidden /> {customer.phone}
            </p>
            <p className="flex items-start gap-2">
              <MapPin className="mt-0.5 h-4 w-4 text-muted" aria-hidden />
              <span>{[customer.address, customer.city, customer.country].filter(Boolean).join(", ") || "No address on file"}</span>
            </p>
            <dl className="divide-y divide-line border-t border-line pt-2">
              <div className="flex justify-between py-2">
                <dt className="text-muted">Licence number</dt>
                <dd className="font-mono">{customer.licenseNumber}</dd>
              </div>
              <div className="flex justify-between py-2">
                <dt className="text-muted">Licence expiry</dt>
                <dd className={licenceExpired ? "font-semibold text-red-600" : ""}>
                  {formatDate(customer.licenseExpiry)}
                  {licenceExpired && " (expired)"}
                </dd>
              </div>
              <div className="flex justify-between py-2">
                <dt className="text-muted">Issued in</dt>
                <dd>{customer.licenseCountry}</dd>
              </div>
              {customer.dateOfBirth && (
                <div className="flex justify-between py-2">
                  <dt className="text-muted">Date of birth</dt>
                  <dd>{formatDate(customer.dateOfBirth)}</dd>
                </div>
              )}
              {customer.user?.lastLoginAt && (
                <div className="flex justify-between py-2">
                  <dt className="text-muted">Last portal login</dt>
                  <dd>{formatDateTime(customer.user.lastLoginAt)}</dd>
                </div>
              )}
            </dl>
            {customer.notes && <p className="rounded-xl bg-card-muted p-3 text-muted">{customer.notes}</p>}
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Rental history" description={`${customer.reservations.length} reservations`} />
          {customer.reservations.length === 0 ? (
            <EmptyState title="No rentals yet" />
          ) : (
            <div className={`${t.wrap} mt-3`}>
              <table className={t.table}>
                <thead>
                  <tr>
                    <th scope="col" className={t.th}>Code</th>
                    <th scope="col" className={t.th}>Vehicle</th>
                    <th scope="col" className={t.th}>Period</th>
                    <th scope="col" className={`${t.th} text-right`}>Total</th>
                    <th scope="col" className={t.th}>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {customer.reservations.map((r) => (
                    <tr key={r.id} className={t.tr}>
                      <td className={t.td}>
                        <Link href={`/reservations/${r.id}`} className="font-mono text-xs font-semibold text-primary hover:underline">
                          {r.code}
                        </Link>
                      </td>
                      <td className={t.td}>
                        <Link href={`/vehicles/${r.vehicle.id}`} className="hover:text-primary">
                          {r.vehicle.brand} {r.vehicle.model}
                        </Link>
                      </td>
                      <td className={`${t.td} whitespace-nowrap`}>
                        {formatDate(r.pickupAt)} – {formatDate(r.returnAt)}
                      </td>
                      <td className={`${t.td} text-right font-semibold`}>{formatMoney(r.totalAmount)}</td>
                      <td className={t.td}>
                        <StatusBadge status={r.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <div className="h-4" />
        </Card>
      </div>
    </>
  );
}
