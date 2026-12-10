import type { Metadata } from "next";
import { siteConfig } from "@/lib/site-config";

export function siteBaseUrl(): string {
  const raw = process.env.NEXT_PUBLIC_SITE_URL ?? "https://sheet-musictomidi.com";
  return raw.replace(/\/+$/, "");
}

export function absoluteUrl(path: string): string {
  return new URL(path, siteBaseUrl() + "/").toString();
}

export function buildMetadata(title: string, description: string, path: string): Metadata {
  const url = absoluteUrl(path);
  const isPreview = process.env.NEXT_PUBLIC_BUILD_ENV === "preview";
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: {
      title,
      description,
      url,
      siteName: siteConfig.name,
      images: siteConfig.ogImage ? [{ url: siteConfig.ogImage }] : undefined,
      type: "website",
    },
    twitter: { card: "summary_large_image" },
    robots: isPreview
      ? { index: false, follow: false }
      : { index: true, follow: true },
  };
}
