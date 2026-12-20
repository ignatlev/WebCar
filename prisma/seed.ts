import "dotenv/config";
import bcrypt from "bcryptjs";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import { PrismaClient } from "../src/generated/prisma/client";
import { calculateQuote, EXTRA_CODES, type ExtraCode } from "../src/lib/pricing";

const db = new PrismaClient({ adapter: new PrismaBetterSqlite3({ url: process.env.DATABASE_URL ?? "file:./prisma/dev.db" }) });

let seed = 20261210;
function rand() {
  seed |= 0;
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const int = (min: number, max: number) => Math.floor(rand() * (max - min + 1)) + min;
const pick = <T,>(arr: readonly T[]): T => arr[Math.floor(rand() * arr.length)];
const DAY = 24 * 60 * 60 * 1000;
const img = (id: string) => `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=1200&q=80`;

export const DEMO_USERS = [
  { email: "admin@webcar.test", name: "Andris Ozols", role: "ADMIN", password: "Webcar-Admin-2026" },
  { email: "manager@webcar.test", name: "Laura Kalniņa", role: "MANAGER", password: "Webcar-Manager-2026" },
  { email: "employee@webcar.test", name: "Mārtiņš Liepiņš", role: "EMPLOYEE", password: "Webcar-Staff-2026" },
  { email: "customer@webcar.test", name: "Elīna Bērziņa", role: "CUSTOMER", password: "Webcar-Customer-2026" },
] as const;

const LOCATIONS = [
  { name: "Rīga Central Station", address: "Stacijas laukums 2", city: "Rīga", postcode: "LV-1050", latitude: 56.9473, longitude: 24.1201, phone: "+371 6700 0101" },
  { name: "Rīga International Airport", address: "Lidosta \"Rīga\", Mārupes novads", city: "Mārupe", postcode: "LV-1053", latitude: 56.9235, longitude: 23.9723, phone: "+371 6700 0102" },
  { name: "Rīga Imanta", address: "Lielirbes iela 29", city: "Rīga", postcode: "LV-1046", latitude: 56.9308, longitude: 24.0383, phone: "+371 6700 0103" },
  { name: "Jūrmala Majori", address: "Jomas iela 1", city: "Jūrmala", postcode: "LV-2015", latitude: 56.9744, longitude: 23.8118, phone: "+371 6700 0104" },
  { name: "Liepāja Station", address: "Rīgas iela 71", city: "Liepāja", postcode: "LV-3401", latitude: 56.5242, longitude: 21.0172, phone: "+371 6700 0105" },
];

type V = {
  brand: string; model: string; year: number; category: string; fuelType: string; transmission: string;
  color: string; seats: number; rate: number; photo: string; description: string;
};
const VEHICLES: V[] = [
  { brand: "Tesla", model: "Model 3", year: 2024, category: "ELECTRIC", fuelType: "ELECTRIC", transmission: "AUTOMATIC", color: "White", seats: 5, rate: 7900, photo: "1560958089-b8a1929cea89", description: "Long Range dual-motor electric saloon with up to 629 km (WLTP) of range, Autopilot and a minimalist cabin." },
  { brand: "Fiat", model: "500", year: 2021, category: "ECONOMY", fuelType: "PETROL", transmission: "MANUAL", color: "Light Blue", seats: 4, rate: 3500, photo: "1549317661-bd32c8ce0db2", description: "Iconic city car that is easy to park and very economical. Perfect for short city trips." },
  { brand: "Volkswagen", model: "Polo", year: 2021, category: "ECONOMY", fuelType: "PETROL", transmission: "MANUAL", color: "Blue", seats: 5, rate: 3900, photo: "1541899481282-d53bffe3c35d", description: "Comfortable and efficient supermini with Apple CarPlay, ideal for everyday driving." },
  { brand: "Nissan", model: "Juke", year: 2022, category: "COMPACT", fuelType: "PETROL", transmission: "MANUAL", color: "Dark Grey", seats: 5, rate: 4900, photo: "1609521263047-f8f205293f24", description: "Compact crossover with a raised driving position, distinctive styling and practical boot." },
  { brand: "Hyundai", model: "Sonata Hybrid", year: 2023, category: "SEDAN", fuelType: "HYBRID", transmission: "AUTOMATIC", color: "Black", seats: 5, rate: 5900, photo: "1619767886558-efdc259cde1a", description: "Spacious hybrid saloon with excellent fuel economy and a quiet, refined ride." },
  { brand: "Lexus", model: "IS 300h", year: 2022, category: "SEDAN", fuelType: "HYBRID", transmission: "AUTOMATIC", color: "Graphite", seats: 5, rate: 7500, photo: "1621007947382-bb3c3994e3fb", description: "Premium self-charging hybrid saloon with a beautifully finished interior." },
  { brand: "Audi", model: "A6", year: 2022, category: "SEDAN", fuelType: "DIESEL", transmission: "AUTOMATIC", color: "Black", seats: 5, rate: 9900, photo: "1606664515524-ed2f786a0bd6", description: "Executive saloon with quattro all-wheel drive, virtual cockpit and adaptive cruise control." },
  { brand: "Mercedes-Benz", model: "GLA 200d", year: 2023, category: "SUV", fuelType: "DIESEL", transmission: "AUTOMATIC", color: "White", seats: 5, rate: 8500, photo: "1590362891991-f776e747a588", description: "Compact premium SUV with MBUX infotainment and a commanding driving position." },
  { brand: "Ford", model: "Explorer", year: 2023, category: "SUV", fuelType: "HYBRID", transmission: "AUTOMATIC", color: "White", seats: 7, rate: 10900, photo: "1533473359331-0135ef1b58bf", description: "Seven-seat plug-in hybrid SUV, ideal for families and long trips with luggage." },
  { brand: "BMW", model: "430i Coupé", year: 2022, category: "LUXURY", fuelType: "PETROL", transmission: "AUTOMATIC", color: "Blue", seats: 4, rate: 11900, photo: "1502877338535-766e1452684a", description: "Elegant two-door coupé combining everyday comfort with sharp handling." },
  { brand: "BMW", model: "M5", year: 2023, category: "LUXURY", fuelType: "PETROL", transmission: "AUTOMATIC", color: "White", seats: 5, rate: 21900, photo: "1555215695-3004980ad54e", description: "High-performance executive saloon with a twin-turbo V8 and xDrive all-wheel drive." },
  { brand: "BMW", model: "M4 Competition", year: 2024, category: "SPORTS", fuelType: "PETROL", transmission: "AUTOMATIC", color: "Red", seats: 4, rate: 23900, photo: "1617531653332-bd46c24f2068", description: "510 hp straight-six sports coupé with track-ready chassis and carbon bucket seats." },
  { brand: "Ford", model: "Mustang GT", year: 2023, category: "SPORTS", fuelType: "PETROL", transmission: "AUTOMATIC", color: "Dark Grey", seats: 4, rate: 14900, photo: "1494976388531-d1058494cdd8", description: "Legendary 5.0-litre V8 muscle car with a thrilling soundtrack." },
  { brand: "Chevrolet", model: "Camaro SS", year: 2022, category: "SPORTS", fuelType: "PETROL", transmission: "AUTOMATIC", color: "Blue", seats: 4, rate: 13900, photo: "1552519507-da3b142c6e3d", description: "American V8 sports coupé with bold styling and launch control." },
  { brand: "Porsche", model: "911 Carrera", year: 2022, category: "SPORTS", fuelType: "PETROL", transmission: "AUTOMATIC", color: "Black", seats: 4, rate: 28900, photo: "1503376780353-7e6692767b70", description: "The definitive sports car: rear-engined flat-six, PDK gearbox and everyday usability." },
  { brand: "Mercedes-AMG", model: "GT", year: 2022, category: "SPORTS", fuelType: "PETROL", transmission: "AUTOMATIC", color: "Grey", seats: 2, rate: 39900, photo: "1618843479313-40f8afb4b4d8", description: "Hand-built 4.0-litre V8 biturbo grand tourer with front-mid-engine balance." },
  { brand: "Lamborghini", model: "Huracán EVO", year: 2022, category: "SPORTS", fuelType: "PETROL", transmission: "AUTOMATIC", color: "Yellow", seats: 2, rate: 89900, photo: "1511919884226-fd3cad34687c", description: "Naturally aspirated V10 supercar. Minimum renter age 25 and full insurance required." },
  { brand: "McLaren", model: "720S", year: 2021, category: "SPORTS", fuelType: "PETROL", transmission: "AUTOMATIC", color: "White", seats: 2, rate: 94900, photo: "1542362567-b07e54358753", description: "Carbon-fibre supercar with dihedral doors and a 720 PS twin-turbo V8." },
];

const PEOPLE = [
  ["Jānis", "Bērziņš"], ["Anna", "Kalniņa"], ["Mārtiņš", "Ozols"], ["Līga", "Jansone"], ["Kristaps", "Krūmiņš"],
  ["Ieva", "Vītola"], ["Roberts", "Zariņš"], ["Laura", "Liepa"], ["Edgars", "Kārkliņš"], ["Santa", "Pētersone"],
  ["Artūrs", "Balodis"], ["Zane", "Eglīte"], ["Rihards", "Siliņš"], ["Agnese", "Lāce"], ["Toms", "Ābols"],
  ["Elza", "Jēkabsone"], ["Dāvis", "Grīnbergs"], ["Marta", "Strautiņa"],
] as const;
const CITIES = ["Rīga", "Rīga", "Rīga", "Jūrmala", "Jelgava", "Liepāja", "Daugavpils", "Ventspils", "Valmiera", "Ogre"];
const STREETS = ["Brīvības iela", "Elizabetes iela", "Krišjāņa Barona iela", "Lāčplēša iela", "Tērbatas iela", "Dzirnavu iela", "Krišjāņa Valdemāra iela"];
const ascii = (s: string) => s.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase();

function vinFor(i: number) {
  const chars = "ABCDEFGHJKLMNPRSTUVWXYZ0123456789";
  let s = "WC";
  for (let k = 0; k < 13; k++) s += chars[int(0, chars.length - 1)];
  return s + String(i).padStart(2, "0");
}
function regFor() {
  const L = "ABCDEFGHJKLMNOPRSTUVZ";
  return `${L[int(0, L.length - 1)]}${L[int(0, L.length - 1)]}-${int(100, 9999)}`;
}
const slug = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[^\w\s-]/g, "").trim().replace(/[\s_-]+/g, "-");

async function main() {
  console.log("Clearing existing data…");
  await db.$transaction([
    db.activityLog.deleteMany(),
    db.transaction.deleteMany(),
    db.reservationCharge.deleteMany(),
    db.reservation.deleteMany(),
    db.maintenanceRecord.deleteMany(),
    db.vehicle.deleteMany(),
    db.deal.deleteMany(),
    db.customer.deleteMany(),
    db.session.deleteMany(),
    db.user.deleteMany(),
    db.location.deleteMany(),
    db.setting.deleteMany(),
  ]);

  const now = new Date();
  now.setSeconds(0, 0);

  const settings: Record<string, string> = {
    companyName: "WebCar Rentals SIA",
    supportEmail: "support@webcar.test",
    supportPhone: "+371 6700 0100",
    address: "Stacijas laukums 2, Rīga, LV-1050, Latvia",
    currency: "EUR",
    defaultPickupHour: "10",
    lateGraceMinutes: "60",
  };
  for (const [key, value] of Object.entries(settings)) await db.setting.create({ data: { key, value } });

  const users: Record<string, string> = {};
  for (const u of DEMO_USERS) {
    const created = await db.user.create({
      data: { email: u.email, name: u.name, role: u.role, passwordHash: await bcrypt.hash(u.password, 12) },
    });
    users[u.role] = created.id;
  }

  const locations = [];
  for (const l of LOCATIONS) locations.push(await db.location.create({ data: l }));

  const customers = [];
  const portal = await db.customer.create({
    data: {
      userId: users.CUSTOMER, firstName: "Elīna", lastName: "Bērziņa", email: "customer@webcar.test", phone: "+371 2000 0123",
      address: "Krišjāņa Barona iela 12", city: "Rīga", licenseNumber: "AT482915", licenseExpiry: new Date(now.getTime() + 900 * DAY),
      dateOfBirth: new Date("1991-04-12"), createdAt: new Date(now.getTime() - 200 * DAY),
    },
  });
  customers.push(portal);
  for (let i = 0; i < 17; i++) {
    const [first, last] = PEOPLE[i];
    customers.push(
      await db.customer.create({
        data: {
          firstName: first, lastName: last, email: `${ascii(first)}.${ascii(last)}${i}@example.com`,
          phone: `+371 2${int(100, 999)} ${int(1000, 9999)}`, address: `${pick(STREETS)} ${int(1, 120)}`, city: pick(CITIES),
          licenseNumber: `${ascii(last).slice(0, 2).toUpperCase()}${int(100000, 999999)}`,
          licenseExpiry: new Date(now.getTime() + int(200, 2500) * DAY),
          dateOfBirth: new Date(Date.UTC(int(1965, 2002), int(0, 11), int(1, 28))),
          status: i === 15 ? "BLOCKED" : i === 16 ? "INACTIVE" : "ACTIVE",
          notes: i === 15 ? "Blocked after unpaid damage charges (demo record)." : "",
          createdAt: new Date(now.getTime() - int(10, 240) * DAY),
        },
      }),
    );
  }
  const bookable = customers.filter((c) => c.status === "ACTIVE");

  const vehicles = [];
  for (let i = 0; i < VEHICLES.length; i++) {
    const v = VEHICLES[i];
    const loc = locations[i % locations.length];
    vehicles.push(
      await db.vehicle.create({
        data: {
          slug: slug(`${v.brand} ${v.model} ${v.year}`),
          brand: v.brand, model: v.model, year: v.year, category: v.category as never, fuelType: v.fuelType as never,
          transmission: v.transmission as never, color: v.color, seats: v.seats, dailyRate: v.rate, description: v.description,
          imageUrl: img(v.photo), registrationNumber: regFor(), vin: vinFor(i), odometerKm: int(6000, 68000),
          locationId: loc.id, latitude: loc.latitude, longitude: loc.longitude, positionUpdatedAt: now,
          nextServiceDue: new Date(now.getTime() + int(20, 200) * DAY),
          createdAt: new Date(now.getTime() - 240 * DAY),
        },
      }),
    );
  }

  const deals = await Promise.all([
    db.deal.create({ data: { name: "Weekly saver", code: "WEEKLY15", description: "15% off rentals of 7 days or more.", discountType: "PERCENTAGE", value: 15, minDays: 7, startsAt: new Date(now.getTime() - 120 * DAY), endsAt: new Date(now.getTime() + 120 * DAY), usageLimit: 200 } }),
    db.deal.create({ data: { name: "Welcome offer", code: "WELCOME20", description: "€20 off your first rental.", discountType: "FIXED", value: 2000, minDays: 1, startsAt: new Date(now.getTime() - 200 * DAY), endsAt: new Date(now.getTime() + 60 * DAY), usageLimit: 500 } }),
    db.deal.create({ data: { name: "Student discount", code: "STUDENT10", description: "10% off for students with a valid student card.", discountType: "PERCENTAGE", value: 10, minDays: 2, startsAt: new Date(now.getTime() - 90 * DAY), endsAt: new Date(now.getTime() + 200 * DAY), usageLimit: null } }),
    db.deal.create({ data: { name: "Summer sale", code: "SUMMER25", description: "25% off summer weekend rentals.", discountType: "PERCENTAGE", value: 25, minDays: 2, startsAt: new Date(now.getTime() - 200 * DAY), endsAt: new Date(now.getTime() - 100 * DAY), usageLimit: 100 } }),
    db.deal.create({ data: { name: "Winter weekend", code: "WINTER50", description: "€50 off weekend luxury rentals (paused).", discountType: "FIXED", value: 5000, minDays: 2, startsAt: new Date(now.getTime() - 10 * DAY), endsAt: new Date(now.getTime() + 80 * DAY), usageLimit: 50, isActive: false } }),
  ]);
  const usableDeals = deals.slice(0, 3);

  const inWorkshop = vehicles[6];
  await db.vehicle.update({ where: { id: inWorkshop.id }, data: { status: "MAINTENANCE" } });
  await db.maintenanceRecord.create({ data: { vehicleId: inWorkshop.id, type: "Brake replacement", description: "Front discs and pads replaced; awaiting parts for rear calipers.", cost: 48000, odometerKm: inWorkshop.odometerKm, status: "IN_PROGRESS", serviceDate: new Date(now.getTime() - 1 * DAY) } });
  for (const v of vehicles.slice(0, 12)) {
    await db.maintenanceRecord.create({ data: { vehicleId: v.id, type: pick(["Annual service", "Oil change", "Tyre replacement", "Technical inspection (CSDD)", "Valet & inspection"]), description: "Routine maintenance (demo record).", cost: int(60, 450) * 100, odometerKm: Math.max(0, v.odometerKm - int(1500, 8000)), status: "COMPLETED", serviceDate: new Date(now.getTime() - int(20, 160) * DAY) } });
  }
  await db.maintenanceRecord.create({ data: { vehicleId: vehicles[12].id, type: "Annual service", description: "Scheduled service booked with dealer.", cost: 32000, status: "SCHEDULED", serviceDate: new Date(now.getTime() + 9 * DAY) } });

  let seq = 0;
  const activityRows: { action: string; entityType: string; entityId: string; message: string; createdAt: Date; userId: string }[] = [];
  for (const v of vehicles) {
    if (v.id === inWorkshop.id) continue;
    let cursor = new Date(now.getTime() - int(170, 185) * DAY);
    cursor.setHours(int(8, 12), 0, 0, 0);
    let hasActive = false;
    while (cursor.getTime() < now.getTime() + 45 * DAY) {
      const days = pick([1, 2, 2, 3, 3, 4, 5, 7, 7, 10]);
      const pickupAt = new Date(cursor);
      const returnAt = new Date(pickupAt.getTime() + days * DAY);
      const customer = pick(bookable);
      const pickupLoc = pick(locations);
      const returnLoc = rand() < 0.8 ? pickupLoc : pick(locations);
      const extras = EXTRA_CODES.filter(() => rand() < 0.2) as ExtraCode[];
      const deal = rand() < 0.15 ? pick(usableDeals) : null;
      const usedDeal = deal && days >= deal.minDays ? deal : null;
      const q = calculateQuote({ dailyRate: v.dailyRate, pickupAt, returnAt, extras, deal: usedDeal });

      let status: "PENDING" | "CONFIRMED" | "ACTIVE" | "COMPLETED" | "CANCELLED";
      if (returnAt < now) status = rand() < 0.08 ? "CANCELLED" : "COMPLETED";
      else if (pickupAt <= now) {
        if (hasActive) break;
        status = "ACTIVE";
        hasActive = true;
      } else status = rand() < 0.1 ? "CANCELLED" : rand() < 0.3 ? "PENDING" : "CONFIRMED";

      const createdAt = new Date(pickupAt.getTime() - int(2, 20) * DAY);
      if (createdAt > now) createdAt.setTime(now.getTime() - int(2, 14 * 24) * 60 * 60 * 1000);
      seq++;
      const code = `WC-${String(createdAt.getFullYear()).slice(2)}${String(createdAt.getMonth() + 1).padStart(2, "0")}${String(createdAt.getDate()).padStart(2, "0")}-${String(seq).padStart(3, "0")}D`;

      let charges = 0;
      const lateDays = status === "COMPLETED" && rand() < 0.08 ? 1 : 0;
      if (lateDays) charges += v.dailyRate;
      const total = q.totalAmount + charges;
      const startOdometerKm = status === "ACTIVE" || status === "COMPLETED" ? v.odometerKm : null;

      const r = await db.reservation.create({
        data: {
          code, customerId: customer.id, vehicleId: v.id, pickupLocationId: pickupLoc.id, returnLocationId: returnLoc.id,
          pickupAt, returnAt, status, dailyRate: v.dailyRate, days: q.days, baseAmount: q.baseAmount,
          extrasAmount: q.extrasAmount, discountAmount: q.discountAmount, chargesAmount: charges, totalAmount: total,
          extras: JSON.stringify(extras), dealId: usedDeal?.id ?? null, createdById: pick([users.ADMIN, users.MANAGER, users.EMPLOYEE]),
          actualPickupAt: status === "ACTIVE" || status === "COMPLETED" ? pickupAt : null,
          actualReturnAt: status === "COMPLETED" ? new Date(returnAt.getTime() + lateDays * DAY) : null,
          startOdometerKm, endOdometerKm: status === "COMPLETED" ? v.odometerKm + days * int(50, 220) : null,
          cancelledAt: status === "CANCELLED" ? new Date(createdAt.getTime() + DAY) : null,
          createdAt,
        },
      });
      if (lateDays) await db.reservationCharge.create({ data: { reservationId: r.id, description: "Late return (1 day)", amount: v.dailyRate, createdAt: returnAt } });
      if (usedDeal && status !== "CANCELLED") await db.deal.update({ where: { id: usedDeal.id }, data: { usageCount: { increment: 1 } } });

      const method = pick(["CARD", "CARD", "CARD", "CASH", "BANK_TRANSFER"] as const);
      const tx = (amount: number, at: Date, extra: Partial<{ status: "COMPLETED" | "REFUNDED"; type: "PAYMENT" | "REFUND"; note: string }> = {}) =>
        db.transaction.create({
          data: {
            reference: `TX-${String(seq).padStart(4, "0")}-${int(1000, 9999)}`, reservationId: r.id, customerId: customer.id,
            type: extra.type ?? "PAYMENT", method, amount, status: extra.status ?? "COMPLETED", isSimulated: true,
            cardLast4: method === "CARD" ? String(int(1000, 9999)) : null, processedAt: at, createdAt: at, note: extra.note ?? "",
          },
        });
      if (status === "COMPLETED" || status === "ACTIVE") await tx(total, createdAt);
      else if (status === "CONFIRMED") {
        if (rand() < 0.6) await tx(total, createdAt);
        else await tx(Math.round(total * 0.3), createdAt, { note: "Deposit" });
      } else if (status === "CANCELLED" && rand() < 0.5) {
        await tx(total, createdAt, { status: "REFUNDED" });
        await tx(total, new Date(createdAt.getTime() + DAY), { type: "REFUND", note: "Refund on cancellation (simulated)" });
      }

      if (now.getTime() - createdAt.getTime() < 6 * DAY) {
        activityRows.push({ userId: r.createdById!, action: "reservation.created", entityType: "Reservation", entityId: r.id, message: `Reservation ${code} created for ${customer.firstName} ${customer.lastName} (${v.brand} ${v.model})`, createdAt });
      }
      if (status === "COMPLETED" && now.getTime() - returnAt.getTime() < 6 * DAY) {
        activityRows.push({ userId: users.EMPLOYEE, action: "rental.returned", entityType: "Reservation", entityId: r.id, message: `${v.brand} ${v.model} returned (${code})`, createdAt: returnAt });
      }

      cursor = new Date(returnAt.getTime() + int(0, 4) * DAY + int(2, 20) * 60 * 60 * 1000);
      cursor.setHours(int(8, 12), 0, 0, 0);
      if (cursor <= returnAt) cursor = new Date(returnAt.getTime() + DAY);
    }
  }

  for (const row of activityRows) await db.activityLog.create({ data: row });
  await db.activityLog.create({ data: { userId: users.EMPLOYEE, action: "maintenance.created", entityType: "Vehicle", entityId: inWorkshop.id, message: `Audi A6 booked into the workshop for brake replacement`, createdAt: new Date(now.getTime() - DAY) } });

  for (const v of vehicles) {
    if (v.id === inWorkshop.id) continue;
    const active = await db.reservation.findFirst({ where: { vehicleId: v.id, status: "ACTIVE" }, include: { pickupLocation: true } });
    const soon = await db.reservation.count({ where: { vehicleId: v.id, status: { in: ["PENDING", "CONFIRMED"] }, pickupAt: { lte: new Date(now.getTime() + DAY) } } });
    if (active) {
      await db.vehicle.update({
        where: { id: v.id },
        data: {
          status: "RENTED",
          latitude: active.pickupLocation.latitude + (rand() - 0.5) * 0.06,
          longitude: active.pickupLocation.longitude + (rand() - 0.5) * 0.08,
          positionUpdatedAt: new Date(now.getTime() - int(5, 90) * 60 * 1000),
        },
      });
    } else if (soon) {
      await db.vehicle.update({ where: { id: v.id }, data: { status: "RESERVED" } });
    }
  }

  const counts = {
    users: await db.user.count(), customers: await db.customer.count(), vehicles: await db.vehicle.count(),
    reservations: await db.reservation.count(), transactions: await db.transaction.count(), deals: await db.deal.count(),
  };
  console.log("Seed complete:", counts);
  console.log("Demo logins:");
  for (const u of DEMO_USERS) console.log(`  ${u.role.padEnd(9)} ${u.email} / ${u.password}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
