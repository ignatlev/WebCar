import type { MetadataRoute } from "next";
import { db } from "@/lib/db";
import { siteUrl } from "@/lib/site";
import { VEHICLE_CATEGORIES } from "@/lib/validation";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = siteUrl();
  const vehicles = await db.vehicle.findMany({ where: { status: { not: "UNAVAILABLE" } }, select: { slug: true, updatedAt: true } });
  return [
    { url: `${base}/`, changeFrequency: "daily", priority: 1 },
    { url: `${base}/cars`, changeFrequency: "daily", priority: 0.9 },
    ...VEHICLE_CATEGORIES.map((c) => ({ url: `${base}/cars?category=${c}`, changeFrequency: "weekly" as const, priority: 0.7 })),
    ...vehicles.map((v) => ({ url: `${base}/cars/${v.slug}`, lastModified: v.updatedAt, changeFrequency: "weekly" as const, priority: 0.8 })),
    { url: `${base}/register`, changeFrequency: "yearly", priority: 0.3 },
  ];
}

export const dynamic = "force-dynamic";
