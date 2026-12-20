import { CalendarCheck, CalendarClock, CalendarX, CarFront, CheckCircle2, type LucideIcon } from "lucide-react";
import type { ReservationStatus } from "@/generated/prisma/enums";
import { cn } from "@/lib/cn";
import { formatDateTime, formatMoney } from "@/lib/format";

type Props = {
  status: ReservationStatus;
  audience: "customer" | "staff";
  created?: boolean;
  pickupAt: Date;
  returnAt: Date;
  actualReturnAt: Date | null;
  pickupLocation: string;
  balance: number;
};

const TONE: Record<ReservationStatus, { icon: LucideIcon; cls: string }> = {
  PENDING: { icon: CalendarClock, cls: "border-amber-200 bg-amber-50 text-amber-950 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-100" },
  CONFIRMED: { icon: CalendarCheck, cls: "border-emerald-200 bg-emerald-50 text-emerald-950 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-100" },
  ACTIVE: { icon: CarFront, cls: "border-sky-200 bg-sky-50 text-sky-950 dark:border-sky-500/30 dark:bg-sky-500/10 dark:text-sky-100" },
  COMPLETED: { icon: CheckCircle2, cls: "border-line bg-card-muted text-ink" },
  CANCELLED: { icon: CalendarX, cls: "border-red-200 bg-red-50 text-red-900 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-200" },
};

export function BookingStatusPanel(p: Props) {
  const { icon: Icon, cls } = TONE[p.status];
  const customer = p.audience === "customer";
  let title: string;
  let body: string;
  switch (p.status) {
    case "PENDING":
      title = p.created ? "Booking received" : "Waiting for confirmation";
      body = customer
        ? `The car is reserved for you from ${formatDateTime(p.pickupAt)} to ${formatDateTime(p.returnAt)}, so nobody else can book these dates. Pay the balance of ${formatMoney(p.balance)} to confirm the booking instantly.`
        : `The vehicle is held for these dates. The booking is confirmed automatically once it is paid in full, or can be confirmed manually.`;
      break;
    case "CONFIRMED":
      title = p.created ? "Booking confirmed" : "Confirmed";
      body = `Collect the car at ${p.pickupLocation} on ${formatDateTime(p.pickupAt)}.${p.balance > 0 ? ` Outstanding balance: ${formatMoney(p.balance)}.` : ""}`;
      break;
    case "ACTIVE":
      title = "On rent";
      body = `The car is due back on ${formatDateTime(p.returnAt)}. Late returns are charged per started day after a one-hour grace period.`;
      break;
    case "COMPLETED":
      title = "Completed";
      body = `The car was returned${p.actualReturnAt ? ` on ${formatDateTime(p.actualReturnAt)}` : ""}.${p.balance > 0 ? ` Outstanding balance: ${formatMoney(p.balance)}.` : " Thank you for renting with WebCar."}`;
      break;
    case "CANCELLED":
      title = "Cancelled";
      body = "This booking was cancelled. Its dates have been released and the car can be booked again. Any payment has been refunded (simulated).";
      break;
  }
  return (
    <div className={cn("mb-6 flex gap-3 rounded-3xl border p-4 sm:p-5", cls)} role={p.created ? "status" : undefined}>
      <Icon className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />
      <div>
        <p className="font-semibold">{title}</p>
        <p className="mt-0.5 text-sm opacity-90">{body}</p>
      </div>
    </div>
  );
}
