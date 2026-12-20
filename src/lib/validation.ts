import { z } from "zod";
import { EXTRA_CODES } from "@/lib/pricing";

const text = (max: number) => z.string().trim().max(max);
const required = (label: string, max = 120) => text(max).min(1, `${label} is required`);
const cents = z.coerce.number().int("Must be a whole amount").min(0, "Cannot be negative");
const date = z.coerce.date({ error: "Enter a valid date" });

export const emailSchema = z.string().trim().toLowerCase().email("Enter a valid email address").max(160);

export const passwordSchema = z
  .string()
  .min(10, "Password must be at least 10 characters")
  .max(128, "Password is too long")
  .regex(/[a-z]/, "Include a lowercase letter")
  .regex(/[A-Z]/, "Include an uppercase letter")
  .regex(/[0-9]/, "Include a number");

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Password is required").max(128),
});

export const registerSchema = z.object({
  firstName: required("First name", 60),
  lastName: required("Last name", 60),
  email: emailSchema,
  phone: required("Phone", 30).regex(/^[+0-9 ()-]{7,30}$/, "Enter a valid phone number"),
  licenseNumber: required("Licence number", 30),
  licenseExpiry: date,
  password: passwordSchema,
});

export const VEHICLE_CATEGORIES = ["ECONOMY", "COMPACT", "SEDAN", "SUV", "LUXURY", "SPORTS", "VAN", "ELECTRIC"] as const;
export const FUEL_TYPES = ["PETROL", "DIESEL", "HYBRID", "ELECTRIC"] as const;
export const TRANSMISSIONS = ["MANUAL", "AUTOMATIC"] as const;
export const VEHICLE_STATUSES = ["AVAILABLE", "RESERVED", "RENTED", "MAINTENANCE", "UNAVAILABLE"] as const;
export const RESERVATION_STATUSES = ["PENDING", "CONFIRMED", "ACTIVE", "COMPLETED", "CANCELLED"] as const;

const currentYear = new Date().getFullYear();

export const vehicleSchema = z.object({
  brand: required("Brand", 60),
  model: required("Model", 60),
  year: z.coerce.number().int().min(1990, "Year must be 1990 or later").max(currentYear + 1, "Year is in the future"),
  registrationNumber: required("Registration", 12)
    .toUpperCase()
    .regex(/^[A-Z0-9 -]{2,12}$/, "Letters, numbers, spaces and hyphens only (e.g. KR-4821)"),
  vin: required("VIN", 17)
    .toUpperCase()
    .regex(/^[A-HJ-NPR-Z0-9]{17}$/, "VIN must be 17 characters (no I, O or Q)"),
  category: z.enum(VEHICLE_CATEGORIES),
  fuelType: z.enum(FUEL_TYPES),
  transmission: z.enum(TRANSMISSIONS),
  color: required("Colour", 30),
  seats: z.coerce.number().int().min(1).max(12),
  odometerKm: z.coerce.number().int().min(0, "Cannot be negative").max(2_000_000),
  dailyRate: cents.min(100, "Daily rate must be at least 1 €"),
  description: text(2000).default(""),
  imageUrl: z
    .string()
    .trim()
    .max(500)
    .refine((v) => v === "" || /^\/api\/uploads\/[a-f0-9]{32}\.(jpg|png|webp)$/.test(v) || /^https:\/\/images\.unsplash\.com\//.test(v), {
      message: "Upload an image or use an images.unsplash.com URL",
    })
    .optional()
    .default(""),
  status: z.enum(VEHICLE_STATUSES).default("AVAILABLE"),
  locationId: z.string().trim().max(40).optional().nullable(),
  nextServiceDue: z.union([date, z.literal(""), z.null()]).optional(),
});

export const maintenanceSchema = z.object({
  type: required("Type", 60),
  description: text(1000).default(""),
  cost: cents,
  odometerKm: z.coerce.number().int().min(0).optional().nullable(),
  status: z.enum(["SCHEDULED", "IN_PROGRESS", "COMPLETED"]),
  serviceDate: date,
});

export const customerSchema = z.object({
  firstName: required("First name", 60),
  lastName: required("Last name", 60),
  email: emailSchema,
  phone: required("Phone", 30).regex(/^[+0-9 ()-]{7,30}$/, "Enter a valid phone number"),
  address: text(200).default(""),
  city: text(80).default(""),
  country: text(80).default("Latvia"),
  dateOfBirth: z.union([date, z.literal(""), z.null()]).optional(),
  licenseNumber: required("Licence number", 30),
  licenseExpiry: date,
  licenseCountry: text(80).default("Latvia"),
  status: z.enum(["ACTIVE", "INACTIVE", "BLOCKED"]).default("ACTIVE"),
  notes: text(2000).default(""),
});

export const reservationSchema = z.object({
  customerId: z.string().trim().min(1, "Select a customer").max(40),
  vehicleId: z.string().trim().min(1, "Select a vehicle").max(40),
  pickupLocationId: z.string().trim().min(1, "Select a pickup location").max(40),
  returnLocationId: z.string().trim().min(1, "Select a return location").max(40),
  pickupAt: date,
  returnAt: date,
  extras: z.array(z.enum(EXTRA_CODES as [string, ...string[]])).max(EXTRA_CODES.length).default([]),
  dealCode: text(30).toUpperCase().optional().default(""),
  notes: text(1000).default(""),
});

export const quoteSchema = reservationSchema.pick({ vehicleId: true, pickupAt: true, returnAt: true, extras: true, dealCode: true });

export const dealSchema = z
  .object({
    name: required("Name", 80),
    code: required("Code", 30)
      .toUpperCase()
      .regex(/^[A-Z0-9_-]{3,30}$/, "3-30 letters, numbers, - or _"),
    description: text(500).default(""),
    discountType: z.enum(["PERCENTAGE", "FIXED"]),
    value: z.coerce.number().int().min(1, "Must be at least 1"),
    minDays: z.coerce.number().int().min(1).max(90).default(1),
    startsAt: date,
    endsAt: date,
    usageLimit: z.union([z.coerce.number().int().min(1), z.literal(""), z.null()]).optional(),
    isActive: z.coerce.boolean().default(true),
  })
  .refine((d) => d.endsAt > d.startsAt, { message: "End date must be after start date", path: ["endsAt"] })
  .refine((d) => d.discountType !== "PERCENTAGE" || d.value <= 100, {
    message: "Percentage cannot exceed 100",
    path: ["value"],
  });

export const paymentSchema = z.object({
  amount: cents.min(1, "Amount must be greater than zero"),
  method: z.enum(["CARD", "CASH", "BANK_TRANSFER"]),
  cardLast4: z
    .string()
    .trim()
    .regex(/^\d{4}$/, "Enter the last 4 digits")
    .optional()
    .or(z.literal("")),
  note: text(300).default(""),
});

export const locationSchema = z.object({
  name: required("Name", 80),
  address: required("Address", 200),
  city: required("City", 80),
  postcode: text(12).optional().default(""),
  phone: text(30).optional().default(""),
});

export const settingsSchema = z.object({
  companyName: z.string().trim().min(2, "Company name is required").max(80),
  supportEmail: z.string().trim().toLowerCase().email("Enter a valid email").max(160),
  supportPhone: z.string().trim().regex(/^[+0-9 ()-]{7,30}$/, "Enter a valid phone number"),
  address: z.string().trim().min(5, "Address is required").max(200),
  defaultPickupHour: z.coerce.number().int().min(0).max(23),
});

export type VehicleInput = z.infer<typeof vehicleSchema>;
export type CustomerInput = z.infer<typeof customerSchema>;
export type ReservationInput = z.infer<typeof reservationSchema>;
