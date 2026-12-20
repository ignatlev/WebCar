import type { Metadata } from "next";
import Link from "next/link";
import { requireStaff } from "@/lib/auth/session";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/misc";
import { EXTRAS, LATE_GRACE_MS } from "@/lib/pricing";
import { formatMoney } from "@/lib/format";

export const metadata: Metadata = { title: "Help Center" };

const FAQ: { q: string; a: React.ReactNode }[] = [
  {
    q: "How is a rental priced?",
    a: (
      <>
        Every started 24-hour period is one rental day. Total = daily rate × days + additional services × days − promo discount. The daily rate is saved on the booking, so
        later price changes never alter existing reservations. Additional services:{" "}
        {Object.values(EXTRAS)
          .map((e) => `${e.label} ${formatMoney(e.perDay)}/day`)
          .join(", ")}
        .
      </>
    ),
  },
  { q: "Why can't I book a vehicle for some dates?", a: "WebCar blocks any booking that overlaps a pending, confirmed or active reservation for the same car, and cars in maintenance or marked unavailable cannot be booked at all. The check runs on the server inside a database transaction, so two people cannot double-book the same car." },
  { q: "What do the reservation statuses mean?", a: "Pending: created, awaiting confirmation or payment. Confirmed: accepted (a fully paid booking is confirmed automatically). Active: the vehicle has been handed over. Completed: the vehicle was returned. Cancelled: released, and anything paid is refunded (simulated)." },
  { q: "How do I hand over and return a car?", a: (<>Open <Link href="/rentals" className="text-primary hover:underline">Active Rentals</Link> or the reservation. Use &ldquo;Hand over vehicle&rdquo; (available from 24 hours before pickup) and record the odometer. On return, use &ldquo;Register return&rdquo; with the final odometer reading (km) and branch. Returns more than {LATE_GRACE_MS / 3600000} hour late are charged an extra day automatically.</>) },
  { q: "Are payments real?", a: "No. WebCar uses a simulated payment workflow for demonstration. Transactions are marked as simulated, only the last four card digits are stored, and no money is transferred." },
  { q: "Is the vehicle tracking live?", a: "No. There is no GPS hardware in this project, so the positions on the Tracking map are demo data. The map tiles (OpenStreetMap), branch geocoding (Nominatim), weather (Open-Meteo) and exchange rates (Frankfurter) are real external APIs called through the WebCar backend." },
  { q: "Who can do what?", a: "Employees manage vehicles, customers, bookings and rentals. Managers can also delete records, manage deals, issue refunds and view statistics and transactions. Administrators also manage company settings and staff accounts. Customers only see their own bookings and profile in the customer portal." },
];

export default async function HelpPage() {
  await requireStaff("dashboard:view");
  return (
    <>
      <PageHeader title="Help Center" description="How WebCar works and answers to common questions." />
      <div className="grid gap-6 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <Card>
          <CardHeader title="Frequently asked questions" />
          <CardBody className="space-y-2">
            {FAQ.map((f) => (
              <details key={f.q} className="group rounded-2xl border border-line p-4 open:bg-card-muted">
                <summary className="cursor-pointer list-none font-semibold marker:hidden">
                  <span className="mr-2 inline-block text-primary transition-transform group-open:rotate-90" aria-hidden>
                    ›
                  </span>
                  {f.q}
                </summary>
                <div className="mt-2 pl-5 text-sm leading-relaxed text-muted">{f.a}</div>
              </details>
            ))}
          </CardBody>
        </Card>
        <Card>
          <CardHeader title="Keyboard shortcuts" />
          <CardBody>
            <dl className="space-y-3 text-sm">
              <div className="flex justify-between">
                <dt>Focus search</dt>
                <dd>
                  <kbd className="rounded border border-line px-1.5">Ctrl</kbd> + <kbd className="rounded border border-line px-1.5">K</kbd>
                </dd>
              </div>
              <div className="flex justify-between">
                <dt>Close dialog or menu</dt>
                <dd>
                  <kbd className="rounded border border-line px-1.5">Esc</kbd>
                </dd>
              </div>
              <div className="flex justify-between">
                <dt>Skip to content</dt>
                <dd>
                  <kbd className="rounded border border-line px-1.5">Tab</kbd> on page load
                </dd>
              </div>
            </dl>
          </CardBody>
        </Card>
      </div>
    </>
  );
}
