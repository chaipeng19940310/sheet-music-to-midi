"use client";
import { useEffect } from "react";
import siteConfig from "@/lib/site-config.json";

// Loads the owner's analytics tags on the production build only. Ids come
// from lib/site-config.json (analyticsTags), never hard-coded, so a later id
// change needs no code. Renders nothing.
export default function Analytics() {
  useEffect(() => {
    if (process.env.NEXT_PUBLIC_BUILD_ENV !== "production") return;
    const tags = (siteConfig as { analyticsTags?: Record<string, unknown> }).analyticsTags ?? {};
    const ga4 = typeof tags.ga4 === "string" && tags.ga4;
    const clarity = typeof tags.clarity === "string" && tags.clarity;
    const gtm = typeof tags.gtm === "string" && tags.gtm;
    const cloudflare = typeof tags.cloudflare === "string" && tags.cloudflare;
    const plausible = tags.plausible as { src?: string; domain?: string } | undefined;
    const w = window as unknown as {
      dataLayer?: unknown[];
      gtag?: (...args: unknown[]) => void;
      clarity?: (...args: unknown[]) => void;
    };
    const script = (src: string, attrs?: Record<string, string>) => {
      const s = document.createElement("script");
      s.src = src;
      s.async = true;
      for (const [k, v] of Object.entries(attrs ?? {})) s.setAttribute(k, v);
      document.head.appendChild(s);
    };
    if (ga4) {
      w.dataLayer = w.dataLayer || [];
      w.gtag = function gtag() {
        w.dataLayer!.push(arguments);
      };
      w.gtag("js", new Date());
      w.gtag("config", ga4);
      script(`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(ga4)}`);
    }
    if (clarity) {
      w.clarity =
        w.clarity ||
        function clarity(...args: unknown[]) {
          ((w.clarity as unknown as { q: unknown[] }).q = (w.clarity as unknown as { q: unknown[] }).q || []).push(args);
        };
      script(`https://www.clarity.ms/tag/${encodeURIComponent(clarity)}`);
    }
    if (gtm) {
      w.dataLayer = w.dataLayer || [];
      w.dataLayer.push({ "gtm.start": Date.now(), event: "gtm.js" });
      script(`https://www.googletagmanager.com/gtm.js?id=${encodeURIComponent(gtm)}`);
    }
    if (cloudflare) {
      script("https://static.cloudflareinsights.com/beacon.min.js", {
        "data-cf-beacon": JSON.stringify({ token: cloudflare }),
      });
    }
    if (plausible && typeof plausible.src === "string" && typeof plausible.domain === "string") {
      script(plausible.src, { "data-domain": plausible.domain });
    }
  }, []);
  return null;
}
