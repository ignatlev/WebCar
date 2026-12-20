import "server-only";
import { db } from "@/lib/db";
import { EXTRAS } from "@/lib/pricing";
import { parseExtras, paymentStatus } from "./reservations";

export async function getReservationDetail(id: string) {
  const r = await db.reservation.findUnique({
    where: { id },
    include: {
      customer: true,
      vehicle: true,
      pickupLocation: true,
      returnLocation: true,
      deal: { select: { code: true, name: true } },
      charges: { orderBy: { createdAt: "asc" } },
      transactions: { orderBy: { createdAt: "asc" } },
      createdBy: { select: { name: true } },
    },
  });
  if (!r) return null;
  const paid = r.transactions
    .filter((t) => t.status === "COMPLETED" || t.status === "REFUNDED")
    .reduce((s, t) => s + (t.type === "PAYMENT" ? t.amount : -t.amount), 0);
  const balance = r.status === "CANCELLED" ? 0 : r.totalAmount - paid;
  const extras = parseExtras(r.extras).map((code) => ({ code, label: EXTRAS[code].label, perDay: EXTRAS[code].perDay }));
  const pay = r.status === "CANCELLED" ? (paid === 0 && r.transactions.some((t) => t.type === "REFUND") ? "REFUNDED" : paymentStatus(r.totalAmount, paid)) : paymentStatus(r.totalAmount, paid);
  return { ...r, paid, balance, extrasList: extras, paymentState: pay };
}

export type ReservationDetail = NonNullable<Awaited<ReturnType<typeof getReservationDetail>>>;
