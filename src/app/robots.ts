import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/site";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: ["/", "/cars"],
      disallow: ["/api/", "/dashboard", "/vehicles", "/reservations", "/calendar", "/customers", "/deals", "/tracking", "/rentals", "/statistics", "/transactions", "/search", "/settings", "/help", "/portal", "/login"],
    },
    sitemap: `${siteUrl()}/sitemap.xml`,
  };
}
