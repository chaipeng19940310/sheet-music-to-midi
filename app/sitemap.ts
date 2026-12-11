import type { MetadataRoute } from "next";
import { siteConfig, siteRoutes } from "@/lib/site-config";

export const dynamic = "force-static";

type ConfigRoute = { path: string; index?: boolean; lastModified?: string };

export default function sitemap(): MetadataRoute.Sitemap {
  const base = (process.env.NEXT_PUBLIC_SITE_URL || "https://sheet-musictomidi.com").replace(
  /\/+$/,
  "",
);
  const configured = (siteConfig.routes ?? []) as ConfigRoute[];

  return siteRoutes
    .filter((route) => {
      // The checkout page is transactional and never indexable; a route the content marks index:false stays out too.
      if (route.path === "/checkout/") return false;
      return configured.find((entry) => entry.path === route.path)?.index !== false;
    })
    .map((route) => {
      // The content's own date, never the build time; a route that declares none carries none.
      const lastModified =
        configured.find((entry) => entry.path === route.path)?.lastModified ?? route.lastModified;
      return {
        url: new URL(route.path, base).toString(),
        ...(lastModified ? { lastModified } : {}),
        changeFrequency: "monthly" as const,
        priority: route.path === "/" ? 1 : 0.7,
      };
    });
}
