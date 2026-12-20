import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { ApiError, toBookingRuleError } from "@/lib/api";
import { getVehicleAvailability } from "@/lib/services/availability";
import {
  cancelReservation,
  createReservation,
  extendRental,
  paidAmount,
  recordPayment,
  returnVehicle,
  startRental,
} from "@/lib/services/reservations";

const DAY = 86_400_000;
let staff: string;
let ids: { customer: string; blocked: string; vehicle: string; maintenance: string; location: string; deal: string };

function at(days: number, hour = 10) {
  const d = new Date(Date.now() + days * DAY);
  d.setHours(hour, 0, 0, 0);
  return d;
}

function booking(over: Partial<Parameters<typeof createReservation>[0]> = {}) {
  return {
    customerId: ids.customer,
    vehicleId: ids.vehicle,
    pickupLocationId: ids.location,
    returnLocationId: ids.location,
    pickupAt: at(10),
    returnAt: at(13),
    extras: [] as string[],
    dealCode: "",
    notes: "",
    ...over,
  };
}

async function expectApiError(p: Promise<unknown>, status: number, message?: RegExp) {
  const err = await p.catch((e) => e);
  expect(err).toBeInstanceOf(ApiError);
  expect((err as ApiError).status).toBe(status);
  if (message) expect((err as ApiError).message).toMatch(message);
}

beforeAll(async () => {
  staff = (await db.user.create({ data: { email: "staff@test.local", name: "Test Staff", role: "EMPLOYEE", passwordHash: "x" } })).id;
  const location = await db.location.create({ data: { name: "Test Branch", address: "Testa iela 1", city: "Rīga", latitude: 56.95, longitude: 24.1 } });
  const vehicle = await db.vehicle.create({
    data: { slug: "test-car", brand: "Test", model: "Car", year: 2024, registrationNumber: "TE-5701", vin: "TESTVIN0000000001", category: "COMPACT", fuelType: "PETROL", transmission: "MANUAL", color: "Red", dailyRate: 5000, odometerKm: 1000, locationId: location.id },
  });
  const maintenance = await db.vehicle.create({
    data: { slug: "broken-car", brand: "Broken", model: "Car", year: 2020, registrationNumber: "BR-1000", vin: "TESTVIN0000000002", category: "COMPACT", fuelType: "PETROL", transmission: "MANUAL", color: "Grey", dailyRate: 3000, status: "MAINTENANCE" },
  });
  const licence = { licenseNumber: "TEST123", licenseExpiry: new Date(Date.now() + 1000 * DAY), phone: "+371 2000 0000" };
  const customer = await db.customer.create({ data: { firstName: "Test", lastName: "Customer", email: "test@example.com", ...licence } });
  const blocked = await db.customer.create({ data: { firstName: "Blocked", lastName: "Customer", email: "blocked@example.com", status: "BLOCKED", ...licence } });
  const deal = await db.deal.create({ data: { name: "Ten off", code: "TEN", discountType: "PERCENTAGE", value: 10, minDays: 2, startsAt: new Date(Date.now() - DAY), endsAt: new Date(Date.now() + 100 * DAY), usageLimit: 1 } });
  ids = { customer: customer.id, blocked: blocked.id, vehicle: vehicle.id, maintenance: maintenance.id, location: location.id, deal: deal.id };
});

beforeEach(async () => {
  await db.activityLog.deleteMany();
  await db.transaction.deleteMany();
  await db.reservationCharge.deleteMany();
  await db.reservation.deleteMany();
  await db.deal.update({ where: { id: ids.deal }, data: { usageCount: 0 } });
  await db.vehicle.update({ where: { id: ids.vehicle }, data: { status: "AVAILABLE", odometerKm: 1000 } });
});

describe("creating reservations", () => {
  it("prices and stores a valid booking as pending", async () => {
    const r = await createReservation(booking({ extras: ["GPS"] }), null);
    expect(r.status).toBe("PENDING");
    expect(r.days).toBe(3);
    expect(r.totalAmount).toBe(3 * 5000 + 3 * 500);
  });

  it("prevents overlapping bookings of the same vehicle (double booking)", async () => {
    await createReservation(booking(), null);
    await expectApiError(createReservation(booking({ pickupAt: at(12), returnAt: at(15) }), null), 409, /already booked/);
    await expectApiError(createReservation(booking({ pickupAt: at(11), returnAt: at(12) }), null), 409);
    expect(await db.reservation.count()).toBe(1);
  });

  it("allows back-to-back bookings and ignores cancelled ones", async () => {
    const first = await createReservation(booking(), null);
    await createReservation(booking({ pickupAt: at(13), returnAt: at(14) }), null);
    await cancelReservation(first.id, staff);
    await createReservation(booking({ pickupAt: at(11), returnAt: at(12) }), null);
    expect(await db.reservation.count({ where: { status: "PENDING" } })).toBe(2);
  });

  it("refuses vehicles in maintenance", async () => {
    await expectApiError(createReservation(booking({ vehicleId: ids.maintenance }), null), 422, /not available/);
  });

  it("refuses blocked customers and invalid dates", async () => {
    await expectApiError(createReservation(booking({ customerId: ids.blocked }), null), 422, /blocked/);
    await expectApiError(createReservation(booking({ pickupAt: at(-2), returnAt: at(1) }), null), 422, /past/);
    await expectApiError(createReservation(booking({ pickupAt: at(5), returnAt: at(4) }), null), 422);
  });

  it("applies a promo code once and enforces its usage limit", async () => {
    const r = await createReservation(booking({ dealCode: "ten" }), null);
    expect(r.discountAmount).toBe(1500);
    expect(r.totalAmount).toBe(13500);
    await expectApiError(createReservation(booking({ pickupAt: at(20), returnAt: at(23), dealCode: "TEN" }), null), 422, /usage limit/);
  });
});

describe("rental lifecycle", () => {
  it("confirms on full payment, hands over, extends, returns and updates the vehicle", async () => {
    const r = await createReservation(booking({ pickupAt: at(0, 23), returnAt: at(3, 23) }), null);
    await recordPayment(r.id, { amount: r.totalAmount, method: "CASH" }, null);
    expect((await db.reservation.findUniqueOrThrow({ where: { id: r.id } })).status).toBe("CONFIRMED");

    await startRental(r.id, staff, 1010);
    expect((await db.vehicle.findUniqueOrThrow({ where: { id: ids.vehicle } })).status).toBe("RENTED");

    const extended = await extendRental(r.id, at(4, 23), staff);
    expect(extended.days).toBe(4);
    expect(extended.totalAmount).toBe(4 * 5000);

    await expectApiError(returnVehicle(r.id, { endOdometerKm: 900 }, staff), 422, /lower than the pickup reading/);
    const done = await returnVehicle(r.id, { endOdometerKm: 1300 }, staff);
    expect(done.status).toBe("COMPLETED");
    const v = await db.vehicle.findUniqueOrThrow({ where: { id: ids.vehicle } });
    expect(v.status).toBe("AVAILABLE");
    expect(v.odometerKm).toBe(1300);
  });

  it("charges late returns automatically", async () => {
    const r = await createReservation(booking({ pickupAt: at(0, 23), returnAt: at(2, 23) }), null);
    await db.reservation.update({ where: { id: r.id }, data: { status: "CONFIRMED" } });
    await startRental(r.id, staff);
    const back = await returnVehicle(r.id, { endOdometerKm: 1100, returnedAt: new Date(at(2, 23).getTime() + DAY + 3 * 3600_000) }, staff);
    expect(back.lateDays).toBe(2);
    expect(back.chargesAmount).toBe(2 * 5000);
  });

  it("does not allow handover long before pickup or invalid transitions", async () => {
    const r = await createReservation(booking(), null);
    await expectApiError(startRental(r.id, staff), 409);
    await db.reservation.update({ where: { id: r.id }, data: { status: "CONFIRMED" } });
    await expectApiError(startRental(r.id, staff), 409, /24 hours/);
    await expectApiError(returnVehicle(r.id, { endOdometerKm: 2000 }, staff), 409);
  });

  it("refunds payments when a booking is cancelled", async () => {
    const r = await createReservation(booking(), null);
    await recordPayment(r.id, { amount: 5000, method: "CARD", cardLast4: "4242" }, null);
    const cancelled = await cancelReservation(r.id, staff);
    expect(cancelled.refunded).toBe(5000);
    expect(await paidAmount(db, r.id)).toBe(0);
    await expectApiError(cancelReservation(r.id, staff), 409);
  });

  it("rejects overpayment", async () => {
    const r = await createReservation(booking(), null);
    await expectApiError(recordPayment(r.id, { amount: r.totalAmount + 1, method: "CASH" }, null), 422, /exceeds/);
  });
});

describe("database-level conflict protection (SQLite triggers)", () => {
  const raw = (pickupAt: Date, returnAt: Date, status: "PENDING" | "CANCELLED" = "PENDING") =>
    db.reservation.create({
      data: {
        code: `RAW-${Math.random().toString(36).slice(2, 8)}`, customerId: ids.customer, vehicleId: ids.vehicle,
        pickupLocationId: ids.location, returnLocationId: ids.location, pickupAt, returnAt, status,
        dailyRate: 5000, days: 1, baseAmount: 5000, totalAmount: 5000,
      },
    });

  it("rejects an overlapping booking even when the application checks are bypassed", async () => {
    await createReservation(booking(), null);
    const err = await raw(at(11), at(12)).catch((e) => e);
    expect(err).toBeInstanceOf(Error);
    const mapped = toBookingRuleError(err);
    expect(mapped?.status).toBe(409);
    expect(await db.reservation.count()).toBe(1);
  });

  it("lets cancelled bookings overlap and blocks re-activating them into a clash", async () => {
    await createReservation(booking(), null);
    const cancelled = await raw(at(11), at(12), "CANCELLED");
    const err = await db.reservation.update({ where: { id: cancelled.id }, data: { status: "PENDING" } }).catch((e) => e);
    expect(toBookingRuleError(err)?.status).toBe(409);
    expect((await db.reservation.findUniqueOrThrow({ where: { id: cancelled.id } })).status).toBe("CANCELLED");
  });

  it("rejects a period whose return is not after its pickup", async () => {
    const err = await raw(at(12), at(12)).catch((e) => e);
    expect(toBookingRuleError(err)?.status).toBe(422);
  });

  it("allows exactly one of several simultaneous bookings for the same dates", async () => {
    const attempts = await Promise.allSettled(Array.from({ length: 5 }, () => createReservation(booking(), null)));
    const ok = attempts.filter((a) => a.status === "fulfilled");
    const failed = attempts.filter((a): a is PromiseRejectedResult => a.status === "rejected");
    expect(ok).toHaveLength(1);
    expect(failed).toHaveLength(4);
    for (const f of failed) {
      expect(f.reason).toBeInstanceOf(ApiError);
      expect((f.reason as ApiError).status).toBe(409);
    }
    expect(await db.reservation.count()).toBe(1);
  });
});

describe("availability service", () => {
  it("returns only periods that hold the vehicle, without customer data", async () => {
    const kept = await createReservation(booking(), null);
    const released = await createReservation(booking({ pickupAt: at(20), returnAt: at(22) }), null);
    await cancelReservation(released.id, staff);
    const a = await getVehicleAvailability(ids.vehicle, at(0), at(40));
    expect(a?.bookable).toBe(true);
    expect(a?.booked).toEqual([{ start: kept.pickupAt.toISOString(), end: kept.returnAt.toISOString(), status: "pending" }]);
    expect(JSON.stringify(a)).not.toContain(ids.customer);
  });

  it("reports vehicles in maintenance as not bookable and unknown vehicles as missing", async () => {
    expect((await getVehicleAvailability(ids.maintenance, at(0), at(10)))?.bookable).toBe(false);
    expect(await getVehicleAvailability("missing", at(0), at(10))).toBeNull();
  });
});
