import type { Metadata } from "next";
import { siteConfig } from "@/lib/site-config";

export function buildMetadata(title: string, description: string, path: string): Metadata {
  const base = (process.env.NEXT_PUBLIC_SITE_URL || "https://sheet-musictomidi.com").replace(
  /\/+$/,
  "",
);
  const url = new URL(path, base).toString();
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: {
      title,
      description,
      url,
      siteName: siteConfig.brandName,
      images: siteConfig.ogImage ? [{ url: siteConfig.ogImage }] : undefined,
      type: "website",
    },
    twitter: { card: "summary_large_image" },
    robots: process.env.NEXT_PUBLIC_BUILD_ENV === "preview" ? { index: false, follow: false } : undefined,
  };
}
