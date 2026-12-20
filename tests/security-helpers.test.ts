import { describe, expect, it } from "vitest";
import { toCsv } from "@/lib/csv";
import { safeNext } from "@/lib/safe-redirect";
import { can, isStaff } from "@/lib/auth/permissions";
import { registerSchema, reservationSchema, vehicleSchema } from "@/lib/validation";

describe("safeNext (open redirect protection)", () => {
  it("accepts same-site paths for the right role", () => {
    expect(safeNext("/portal/book?vehicle=x", "CUSTOMER")).toBe("/portal/book?vehicle=x");
    expect(safeNext("/vehicles", "MANAGER")).toBe("/vehicles");
  });
  it("rejects absolute and protocol-relative URLs", () => {
    expect(safeNext("https://evil.example", "CUSTOMER")).toBeNull();
    expect(safeNext("//evil.example", "CUSTOMER")).toBeNull();
    expect(safeNext("/\\evil.example", "CUSTOMER")).toBeNull();
  });
  it("does not send customers to staff pages or staff to the portal", () => {
    expect(safeNext("/dashboard", "CUSTOMER")).toBeNull();
    expect(safeNext("/portal", "ADMIN")).toBeNull();
  });
});

describe("toCsv", () => {
  it("quotes commas, quotes and newlines", () => {
    expect(toCsv(["a", "b"], [['x,y', 'say "hi"']])).toBe('a,b\r\n"x,y","say ""hi"""\r\n');
  });
  it("neutralises spreadsheet formula injection", () => {
    expect(toCsv(["name"], [["=HYPERLINK(\"http://evil\")"]])).toContain("'=HYPERLINK");
    expect(toCsv(["n"], [["+1"], ["@SUM(A1)"]])).toBe("n\r\n'+1\r\n'@SUM(A1)\r\n");
  });
  it("leaves numbers untouched (including negatives)", () => {
    expect(toCsv(["n"], [[-5]])).toBe("n\r\n-5\r\n");
  });
});

describe("role-based permissions", () => {
  it("lets employees run rentals but not delete or see finances", () => {
    expect(can("EMPLOYEE", "rentals:manage")).toBe(true);
    expect(can("EMPLOYEE", "vehicles:delete")).toBe(false);
    expect(can("EMPLOYEE", "statistics:view")).toBe(false);
    expect(can("EMPLOYEE", "transactions:refund")).toBe(false);
  });
  it("reserves settings and user management for administrators", () => {
    expect(can("ADMIN", "users:manage")).toBe(true);
    expect(can("MANAGER", "users:manage")).toBe(false);
    expect(can("MANAGER", "transactions:refund")).toBe(true);
  });
  it("gives customers portal access only", () => {
    expect(can("CUSTOMER", "portal:use")).toBe(true);
    expect(can("CUSTOMER", "dashboard:view")).toBe(false);
    expect(isStaff("CUSTOMER")).toBe(false);
    expect(can(null, "dashboard:view")).toBe(false);
  });
});

describe("input validation", () => {
  const vehicle = {
    brand: "Ford", model: "Focus", year: 2024, registrationNumber: "kr-4821", vin: "wf0axxgcdaxx12345", category: "COMPACT",
    fuelType: "PETROL", transmission: "MANUAL", color: "Blue", seats: 5, odometerKm: 10, dailyRate: 4500,
  };
  it("normalises registration and VIN to upper case", () => {
    const v = vehicleSchema.parse(vehicle);
    expect(v.registrationNumber).toBe("KR-4821");
    expect(v.vin).toBe("WF0AXXGCDAXX12345");
  });
  it("rejects invalid VINs and script-like image URLs", () => {
    expect(vehicleSchema.safeParse({ ...vehicle, vin: "IOQ" }).success).toBe(false);
    expect(vehicleSchema.safeParse({ ...vehicle, imageUrl: "javascript:alert(1)" }).success).toBe(false);
  });
  it("requires strong passwords at registration", () => {
    const base = { firstName: "A", lastName: "B", email: "a@b.com", phone: "07700 900000", licenseNumber: "X1", licenseExpiry: "2030-01-01" };
    expect(registerSchema.safeParse({ ...base, password: "password" }).success).toBe(false);
    expect(registerSchema.safeParse({ ...base, password: "Str0ngPassword" }).success).toBe(true);
  });
  it("only accepts known extra services", () => {
    const r = { customerId: "c", vehicleId: "v", pickupLocationId: "l", returnLocationId: "l", pickupAt: "2027-01-01", returnAt: "2027-01-02" };
    expect(reservationSchema.safeParse({ ...r, extras: ["GPS"] }).success).toBe(true);
    expect(reservationSchema.safeParse({ ...r, extras: ["FREE_CAR"] }).success).toBe(false);
  });
});
