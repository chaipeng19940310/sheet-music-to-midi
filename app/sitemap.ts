import type { MetadataRoute } from "next";
import { siteRoutes } from "@/lib/site-config";
import { content } from "@/lib/content";
import { absoluteUrl } from "@/lib/meta";

export const dynamic = "force-static";

export default function sitemap(): MetadataRoute.Sitemap {
  // The checkout page is transactional and never indexable.
  return siteRoutes
    .filter((route) => route.path !== "/checkout/")
    .map((route) => {
      const schema = (content(route.key) as { schema?: { dateModified?: string } })
        .schema;
      return {
        url: absoluteUrl(route.path),
        lastModified: schema?.dateModified
          ? new Date(schema.dateModified)
          : new Date(),
        changeFrequency: "monthly" as const,
        priority: route.path === "/" ? 1 : 0.7,
      };
    });
}
