import type { MetadataRoute } from "next";
import { siteRoutes } from "@/lib/site-config";

export const dynamic = "force-static";

export default function sitemap(): MetadataRoute.Sitemap {
  const base = process.env.NEXT_PUBLIC_SITE_URL ?? "https://sheet-musictomidi.com";
  // The checkout page is transactional and never indexable.
  const paths = siteRoutes
    .map((r) => r.path)
    .filter((path) => path !== "/checkout/");
  return paths.map((path) => ({
    url: new URL(path, base).toString(),
    lastModified: new Date(),
    changeFrequency: "monthly",
    priority: path === "/" ? 1 : 0.7,
  }));
}
