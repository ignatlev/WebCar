import "server-only";
import { randomBytes } from "node:crypto";
import { db } from "@/lib/db";
import { ApiError, toBookingRuleError } from "@/lib/api";
import { logActivity } from "@/lib/activity";
import { formatDateTime } from "@/lib/format";
import type { Prisma } from "@/generated/prisma/client";
import type { ReservationStatus } from "@/generated/prisma/enums";
import {
  calculateQuote,
  canHandOver,
  EXTRAS,
  lateReturnDays,
  validateDeal,
  validateRentalPeriod,
  type ExtraCode,
  type Quote,
} from "@/lib/pricing";
import type { ReservationInput } from "@/lib/validation";

type Tx = Prisma.TransactionClient;

async function transaction<T>(fn: (tx: Tx) => Promise<T>): Promise<T> {
  try {
    return await db.$transaction(fn);
  } catch (err) {
    throw toBookingRuleError(err) ?? err;
  }
}

export const BLOCKING_STATUSES: ReservationStatus[] = ["PENDING", "CONFIRMED", "ACTIVE"];
const UNBOOKABLE_VEHICLE = ["MAINTENANCE", "UNAVAILABLE"] as const;

export function newReservationCode(): string {
  const d = new Date();
  const ymd = `${String(d.getFullYear()).slice(2)}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`;
  return `WC-${ymd}-${randomBytes(3).toString("hex").toUpperCase()}`;
}

export function newTransactionRef(): string {
  return `TX-${Date.now().toString(36).toUpperCase()}-${randomBytes(2).toString("hex").toUpperCase()}`;
}

export function parseExtras(json: string): ExtraCode[] {
  try {
    const value = JSON.parse(json);
    return Array.isArray(value) ? value.filter((c): c is ExtraCode => c in EXTRAS) : [];
  } catch {
    return [];
  }
}

export async function findConflicts(tx: Tx, vehicleId: string, pickupAt: Date, returnAt: Date, excludeId?: string) {
  return tx.reservation.findMany({
    where: {
      vehicleId,
      status: { in: BLOCKING_STATUSES },
      id: excludeId ? { not: excludeId } : undefined,
      pickupAt: { lt: returnAt },
      returnAt: { gt: pickupAt },
    },
    select: { id: true, code: true, pickupAt: true, returnAt: true },
  });
}

type QuoteRequest = Pick<ReservationInput, "vehicleId" | "pickupAt" | "returnAt" | "extras" | "dealCode">;

export async function buildQuote(tx: Tx, input: QuoteRequest, opts: { checkConflicts?: boolean; excludeId?: string } = {}) {
  const fields: Record<string, string> = {};

  const vehicle = await tx.vehicle.findUnique({ where: { id: input.vehicleId } });
  if (!vehicle) throw new ApiError(422, "Selected vehicle does not exist.", { vehicleId: "Vehicle not found" });
  if ((UNBOOKABLE_VEHICLE as readonly string[]).includes(vehicle.status)) {
    throw new ApiError(422, `${vehicle.brand} ${vehicle.model} is not available for booking (${vehicle.status.toLowerCase()}).`, {
      vehicleId: "Vehicle cannot be booked",
    });
  }

  const periodError = validateRentalPeriod(input.pickupAt, input.returnAt);
  if (periodError) {
    fields[periodError.startsWith("Pickup") ? "pickupAt" : "returnAt"] = periodError;
    throw new ApiError(422, periodError, fields);
  }

  if (opts.checkConflicts !== false) {
    const conflicts = await findConflicts(tx, vehicle.id, input.pickupAt, input.returnAt, opts.excludeId);
    if (conflicts.length > 0) {
      const periods = conflicts.map((c) => `${formatDateTime(c.pickupAt)} – ${formatDateTime(c.returnAt)}`).join("; ");
      throw new ApiError(409, `This vehicle is already booked for an overlapping period (${periods}). Please choose other dates or another vehicle.`, {
        pickupAt: "Vehicle not available for these dates",
      });
    }
  }

  let deal = null;
  const extras = (input.extras ?? []) as ExtraCode[];
  const draft = calculateQuote({ dailyRate: vehicle.dailyRate, pickupAt: input.pickupAt, returnAt: input.returnAt, extras });
  if (input.dealCode) {
    deal = await tx.deal.findUnique({ where: { code: input.dealCode.toUpperCase() } });
    if (!deal) throw new ApiError(422, "Promo code not found.", { dealCode: "Promo code not found" });
    const dealError = validateDeal(deal, draft.days);
    if (dealError) throw new ApiError(422, dealError, { dealCode: dealError });
  }

  const quote: Quote = deal
    ? calculateQuote({ dailyRate: vehicle.dailyRate, pickupAt: input.pickupAt, returnAt: input.returnAt, extras, deal })
    : draft;
  return { vehicle, deal, quote, extras };
}

export async function syncVehicleStatus(tx: Tx, vehicleId: string, now: Date = new Date()) {
  const vehicle = await tx.vehicle.findUnique({ where: { id: vehicleId }, select: { status: true } });
  if (!vehicle || (UNBOOKABLE_VEHICLE as readonly string[]).includes(vehicle.status)) return;

  const active = await tx.reservation.count({ where: { vehicleId, status: "ACTIVE" } });
  let status: "AVAILABLE" | "RESERVED" | "RENTED" = "AVAILABLE";
  if (active > 0) status = "RENTED";
  else {
    const soon = await tx.reservation.count({
      where: {
        vehicleId,
        status: { in: ["PENDING", "CONFIRMED"] },
        pickupAt: { lte: new Date(now.getTime() + 24 * 60 * 60 * 1000) },
        returnAt: { gt: now },
      },
    });
    if (soon > 0) status = "RESERVED";
  }
  if (status !== vehicle.status) await tx.vehicle.update({ where: { id: vehicleId }, data: { status } });
}

export async function refreshFleetStatuses() {
  const vehicles = await db.vehicle.findMany({
    where: { status: { in: ["AVAILABLE", "RESERVED", "RENTED"] } },
    select: { id: true },
  });
  await transaction(async (tx) => {
    for (const v of vehicles) await syncVehicleStatus(tx, v.id);
  });
}

export async function createReservation(input: ReservationInput, actorUserId: string | null) {
  const reservation = await transaction(async (tx) => {
    const customer = await tx.customer.findUnique({ where: { id: input.customerId } });
    if (!customer) throw new ApiError(422, "Selected customer does not exist.", { customerId: "Customer not found" });
    if (customer.status === "BLOCKED") throw new ApiError(422, "This customer is blocked from making reservations.", { customerId: "Customer is blocked" });
    if (customer.licenseExpiry < input.returnAt) {
      throw new ApiError(422, "The customer's driving licence expires before the return date.", { customerId: "Licence expires before return" });
    }

    const [pickup, ret] = await Promise.all([
      tx.location.findFirst({ where: { id: input.pickupLocationId, isActive: true } }),
      tx.location.findFirst({ where: { id: input.returnLocationId, isActive: true } }),
    ]);
    if (!pickup) throw new ApiError(422, "Pickup location is invalid.", { pickupLocationId: "Invalid location" });
    if (!ret) throw new ApiError(422, "Return location is invalid.", { returnLocationId: "Invalid location" });

    const { vehicle, deal, quote, extras } = await buildQuote(tx, input);

    const created = await tx.reservation.create({
      data: {
        code: newReservationCode(),
        customerId: customer.id,
        vehicleId: vehicle.id,
        pickupLocationId: pickup.id,
        returnLocationId: ret.id,
        pickupAt: input.pickupAt,
        returnAt: input.returnAt,
        status: "PENDING",
        dailyRate: quote.dailyRate,
        days: quote.days,
        baseAmount: quote.baseAmount,
        extrasAmount: quote.extrasAmount,
        discountAmount: quote.discountAmount,
        totalAmount: quote.totalAmount,
        extras: JSON.stringify(extras),
        dealId: deal?.id ?? null,
        notes: input.notes ?? "",
        createdById: actorUserId,
      },
    });
    if (deal) await tx.deal.update({ where: { id: deal.id }, data: { usageCount: { increment: 1 } } });
    await syncVehicleStatus(tx, vehicle.id);
    return { ...created, vehicleName: `${vehicle.brand} ${vehicle.model}`, customerName: `${customer.firstName} ${customer.lastName}` };
  });

  await logActivity({
    userId: actorUserId,
    action: "reservation.created",
    entityType: "Reservation",
    entityId: reservation.id,
    message: `Reservation ${reservation.code} created for ${reservation.customerName} (${reservation.vehicleName})`,
  });
  return reservation;
}

const TRANSITIONS: Record<ReservationStatus, ReservationStatus[]> = {
  PENDING: ["CONFIRMED", "CANCELLED"],
  CONFIRMED: ["ACTIVE", "CANCELLED"],
  ACTIVE: ["COMPLETED"],
  COMPLETED: [],
  CANCELLED: [],
};

export function assertTransition(from: ReservationStatus, to: ReservationStatus) {
  if (!TRANSITIONS[from].includes(to)) {
    throw new ApiError(409, `Cannot change a ${from.toLowerCase()} reservation to ${to.toLowerCase()}.`);
  }
}

async function loadReservation(tx: Tx, id: string) {
  const r = await tx.reservation.findUnique({ where: { id }, include: { vehicle: true, customer: true } });
  if (!r) throw new ApiError(404, "Reservation not found.");
  return r;
}

export async function confirmReservation(id: string, actorUserId: string) {
  const r = await transaction(async (tx) => {
    const r = await loadReservation(tx, id);
    assertTransition(r.status, "CONFIRMED");
    const updated = await tx.reservation.update({ where: { id }, data: { status: "CONFIRMED" } });
    await syncVehicleStatus(tx, r.vehicleId);
    return { ...updated, label: `${r.vehicle.brand} ${r.vehicle.model}` };
  });
  await logActivity({ userId: actorUserId, action: "reservation.confirmed", entityType: "Reservation", entityId: id, message: `Reservation ${r.code} confirmed (${r.label})` });
  return r;
}

export async function startRental(id: string, actorUserId: string, startOdometerKm?: number) {
  const r = await transaction(async (tx) => {
    const r = await loadReservation(tx, id);
    assertTransition(r.status, "ACTIVE");
    if (!canHandOver(r.pickupAt)) {
      throw new ApiError(409, "The vehicle can only be handed over from 24 hours before the booked pickup time.");
    }
    if ((UNBOOKABLE_VEHICLE as readonly string[]).includes(r.vehicle.status)) {
      throw new ApiError(409, "The vehicle is currently unavailable and cannot be handed over.");
    }
    const otherActive = await tx.reservation.count({ where: { vehicleId: r.vehicleId, status: "ACTIVE", id: { not: id } } });
    if (otherActive > 0) throw new ApiError(409, "This vehicle has not been returned from its previous rental yet.");
    const odometerKm = startOdometerKm ?? r.vehicle.odometerKm;
    if (odometerKm < r.vehicle.odometerKm) throw new ApiError(422, "The pickup odometer reading cannot be lower than the vehicle's recorded odometer (km).", { startOdometerKm: "Too low" });
    const updated = await tx.reservation.update({
      where: { id },
      data: { status: "ACTIVE", actualPickupAt: new Date(), startOdometerKm: odometerKm },
    });
    await tx.vehicle.update({ where: { id: r.vehicleId }, data: { odometerKm } });
    await syncVehicleStatus(tx, r.vehicleId);
    return { ...updated, label: `${r.vehicle.brand} ${r.vehicle.model}`, customer: `${r.customer.firstName} ${r.customer.lastName}` };
  });
  await logActivity({ userId: actorUserId, action: "rental.started", entityType: "Reservation", entityId: id, message: `${r.customer} picked up ${r.label} (${r.code})` });
  return r;
}

export async function addCharge(tx: Tx, reservationId: string, description: string, amount: number) {
  await tx.reservationCharge.create({ data: { reservationId, description, amount } });
  await tx.reservation.update({
    where: { id: reservationId },
    data: { chargesAmount: { increment: amount }, totalAmount: { increment: amount } },
  });
}

export async function recordAdditionalCharge(id: string, description: string, amount: number, actorUserId: string) {
  const r = await transaction(async (tx) => {
    const r = await loadReservation(tx, id);
    if (r.status !== "ACTIVE" && r.status !== "COMPLETED") throw new ApiError(409, "Charges can only be added to active or completed rentals.");
    await addCharge(tx, id, description, amount);
    return r;
  });
  await logActivity({ userId: actorUserId, action: "rental.charge", entityType: "Reservation", entityId: id, message: `Additional charge on ${r.code}: ${description}` });
}

export async function returnVehicle(
  id: string,
  input: { endOdometerKm: number; returnLocationId?: string; returnedAt?: Date },
  actorUserId: string,
) {
  const r = await transaction(async (tx) => {
    const r = await loadReservation(tx, id);
    assertTransition(r.status, "COMPLETED");
    const returnedAt = input.returnedAt ?? new Date();
    const start = r.startOdometerKm ?? r.vehicle.odometerKm;
    if (input.endOdometerKm < start) throw new ApiError(422, `The return odometer reading cannot be lower than the pickup reading (${start} km).`, { endOdometerKm: "Too low" });

    const returnLocationId = input.returnLocationId ?? r.returnLocationId;
    const location = await tx.location.findUnique({ where: { id: returnLocationId } });
    if (!location) throw new ApiError(422, "Return location is invalid.", { returnLocationId: "Invalid location" });

    const lateDays = lateReturnDays(r.returnAt, returnedAt);
    if (lateDays > 0) await addCharge(tx, id, `Late return (${lateDays} day${lateDays > 1 ? "s" : ""})`, lateDays * r.dailyRate);

    const updated = await tx.reservation.update({
      where: { id },
      data: { status: "COMPLETED", actualReturnAt: returnedAt, endOdometerKm: input.endOdometerKm, returnLocationId },
    });
    await tx.vehicle.update({
      where: { id: r.vehicleId },
      data: {
        odometerKm: input.endOdometerKm,
        locationId: location.id,
        latitude: location.latitude,
        longitude: location.longitude,
        positionUpdatedAt: returnedAt,
      },
    });
    await syncVehicleStatus(tx, r.vehicleId);
    return { ...updated, lateDays, label: `${r.vehicle.brand} ${r.vehicle.model}` };
  });
  await logActivity({
    userId: actorUserId,
    action: "rental.returned",
    entityType: "Reservation",
    entityId: id,
    message: `${r.label} returned (${r.code})${r.lateDays ? ` — ${r.lateDays} day(s) late` : ""}`,
  });
  return r;
}

export async function extendRental(id: string, newReturnAt: Date, actorUserId: string) {
  const r = await transaction(async (tx) => {
    const r = await loadReservation(tx, id);
    if (!["PENDING", "CONFIRMED", "ACTIVE"].includes(r.status)) throw new ApiError(409, "Only upcoming or active rentals can be extended.");
    if (newReturnAt <= r.returnAt) throw new ApiError(422, "The new return time must be later than the current one.", { returnAt: "Must be later" });
    const periodError = validateRentalPeriod(r.pickupAt, newReturnAt, new Date(Math.min(Date.now(), r.pickupAt.getTime())));
    if (periodError) throw new ApiError(422, periodError, { returnAt: periodError });
    const conflicts = await findConflicts(tx, r.vehicleId, r.returnAt, newReturnAt, id);
    if (conflicts.length) throw new ApiError(409, `Cannot extend: the vehicle is booked from ${conflicts[0].pickupAt.toISOString().slice(0, 10)} (${conflicts[0].code}).`, { returnAt: "Conflicts with another booking" });

    const deal = r.dealId ? await tx.deal.findUnique({ where: { id: r.dealId } }) : null;
    const quote = calculateQuote({ dailyRate: r.dailyRate, pickupAt: r.pickupAt, returnAt: newReturnAt, extras: parseExtras(r.extras), deal });
    const updated = await tx.reservation.update({
      where: { id },
      data: {
        returnAt: newReturnAt,
        days: quote.days,
        baseAmount: quote.baseAmount,
        extrasAmount: quote.extrasAmount,
        discountAmount: quote.discountAmount,
        totalAmount: quote.totalAmount + r.chargesAmount,
      },
    });
    return { ...updated, label: `${r.vehicle.brand} ${r.vehicle.model}` };
  });
  await logActivity({ userId: actorUserId, action: "rental.extended", entityType: "Reservation", entityId: id, message: `${r.code} extended to ${newReturnAt.toISOString().slice(0, 16).replace("T", " ")}` });
  return r;
}

export async function cancelReservation(id: string, actorUserId: string, reason = "") {
  const r = await transaction(async (tx) => {
    const r = await loadReservation(tx, id);
    assertTransition(r.status, "CANCELLED");
    const updated = await tx.reservation.update({
      where: { id },
      data: { status: "CANCELLED", cancelledAt: new Date(), notes: reason ? `${r.notes}\nCancelled: ${reason}`.trim() : r.notes },
    });
    if (r.dealId) await tx.deal.update({ where: { id: r.dealId }, data: { usageCount: { decrement: 1 } } });

    const paid = await paidAmount(tx, id);
    if (paid > 0) {
      await tx.transaction.create({
        data: {
          reference: newTransactionRef(),
          reservationId: id,
          customerId: r.customerId,
          type: "REFUND",
          method: "CARD",
          amount: paid,
          status: "COMPLETED",
          isSimulated: true,
          processedAt: new Date(),
          note: "Automatic refund on cancellation (simulated)",
        },
      });
      await tx.transaction.updateMany({ where: { reservationId: id, type: "PAYMENT", status: "COMPLETED" }, data: { status: "REFUNDED" } });
    }
    await syncVehicleStatus(tx, r.vehicleId);
    return { ...updated, refunded: paid };
  });
  await logActivity({ userId: actorUserId, action: "reservation.cancelled", entityType: "Reservation", entityId: id, message: `Reservation ${r.code} cancelled` });
  return r;
}

export async function paidAmount(tx: Tx, reservationId: string): Promise<number> {
  const rows = await tx.transaction.findMany({
    where: { reservationId, status: { in: ["COMPLETED", "REFUNDED"] } },
    select: { type: true, amount: true },
  });
  return rows.reduce((sum, t) => sum + (t.type === "PAYMENT" ? t.amount : -t.amount), 0);
}

export function paymentStatus(total: number, paid: number): "PAID" | "PARTIAL" | "UNPAID" | "REFUNDED" {
  if (paid <= 0) return total === 0 ? "PAID" : "UNPAID";
  if (paid >= total) return "PAID";
  return "PARTIAL";
}

export async function recordPayment(
  reservationId: string,
  input: { amount: number; method: "CARD" | "CASH" | "BANK_TRANSFER"; cardLast4?: string; note?: string },
  actorUserId: string | null,
) {
  const tx = await transaction(async (tx) => {
    const r = await loadReservation(tx, reservationId);
    if (r.status === "CANCELLED") throw new ApiError(409, "Cannot take a payment for a cancelled reservation.");
    const paid = await paidAmount(tx, reservationId);
    const outstanding = r.totalAmount - paid;
    if (outstanding <= 0) throw new ApiError(409, "This reservation is already fully paid.");
    if (input.amount > outstanding) throw new ApiError(422, "Amount exceeds the outstanding balance.", { amount: `Maximum is ${(outstanding / 100).toFixed(2)}` });
    if (input.method === "CARD" && !input.cardLast4) throw new ApiError(422, "Enter the last 4 card digits.", { cardLast4: "Required for card payments" });

    const created = await tx.transaction.create({
      data: {
        reference: newTransactionRef(),
        reservationId,
        customerId: r.customerId,
        type: "PAYMENT",
        method: input.method,
        amount: input.amount,
        status: "COMPLETED",
        isSimulated: true,
        cardLast4: input.method === "CARD" ? input.cardLast4 : null,
        note: input.note ?? "",
        processedAt: new Date(),
      },
    });
    if (r.status === "PENDING" && paid + input.amount >= r.totalAmount) {
      await tx.reservation.update({ where: { id: reservationId }, data: { status: "CONFIRMED" } });
      await syncVehicleStatus(tx, r.vehicleId);
    }
    return { ...created, code: r.code };
  });
  await logActivity({ userId: actorUserId, action: "payment.recorded", entityType: "Transaction", entityId: tx.id, message: `Simulated payment ${tx.reference} received for ${tx.code}` });
  return tx;
}

export async function refundTransaction(transactionId: string, actorUserId: string) {
  const t = await transaction(async (tx) => {
    const t = await tx.transaction.findUnique({ where: { id: transactionId }, include: { reservation: true } });
    if (!t) throw new ApiError(404, "Transaction not found.");
    if (t.type !== "PAYMENT" || t.status !== "COMPLETED") throw new ApiError(409, "Only completed payments can be refunded.");
    await tx.transaction.update({ where: { id: t.id }, data: { status: "REFUNDED" } });
    const refund = await tx.transaction.create({
      data: {
        reference: newTransactionRef(),
        reservationId: t.reservationId,
        customerId: t.customerId,
        type: "REFUND",
        method: t.method,
        amount: t.amount,
        status: "COMPLETED",
        isSimulated: true,
        cardLast4: t.cardLast4,
        processedAt: new Date(),
        note: `Refund of ${t.reference} (simulated)`,
      },
    });
    return { ...refund, original: t.reference };
  });
  await logActivity({ userId: actorUserId, action: "payment.refunded", entityType: "Transaction", entityId: t.id, message: `Simulated refund ${t.reference} issued for ${t.original}` });
  return t;
}
