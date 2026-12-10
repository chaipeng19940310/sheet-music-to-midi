"use client";

import { useEffect } from "react";
import siteConfig from "@/lib/site-config.json";

type AnalyticsTags = {
  ga4?: string;
  clarity?: string;
  cloudflare?: string;
  gtm?: string;
  plausible?: { src?: string; domain?: string };
};

type Win = Window & {
  dataLayer?: unknown[];
  gtag?: (...args: unknown[]) => void;
  clarity?: ((...args: unknown[]) => void) & { q?: unknown[] };
};

function appendScript(src: string, attrs: Record<string, string> = {}, defer = false) {
  const s = document.createElement("script");
  s.src = src;
  s.async = true;
  if (defer) s.defer = true;
  for (const [k, v] of Object.entries(attrs)) s.setAttribute(k, v);
  document.head.appendChild(s);
  return s;
}

/**
 * Renders nothing: loads the owner's analytics tags from lib/site-config.json
 * (key analyticsTags) on the production build only, never on a preview.
 * Every id comes from the config, so a later id change needs no code.
 */
export default function Analytics() {
  useEffect(() => {
    if (process.env.NEXT_PUBLIC_BUILD_ENV !== "production") return;
    const tags = (siteConfig as { analyticsTags?: AnalyticsTags }).analyticsTags ?? {};
    const w = window as Win;

    // Google Tag Manager: dataLayer bootstrap, then gtm.js.
    if (tags.gtm) {
      w.dataLayer = w.dataLayer || [];
      w.dataLayer.push({ "gtm.start": Date.now(), event: "gtm.js" });
      appendScript(`https://www.googletagmanager.com/gtm.js?id=${tags.gtm}`);
    }

    // Google Analytics 4: gtag bootstrap, then gtag.js.
    if (tags.ga4) {
      w.dataLayer = w.dataLayer || [];
      w.gtag = function gtag() {
        // eslint-disable-next-line prefer-rest-params
        (w.dataLayer as unknown[]).push(arguments);
      };
      w.gtag("js", new Date());
      w.gtag("config", tags.ga4);
      appendScript(`https://www.googletagmanager.com/gtag/js?id=${tags.ga4}`);
    }

    // Microsoft Clarity: clarity queue bootstrap, then its tag.
    if (tags.clarity) {
      w.clarity =
        w.clarity ||
        function clarity() {
          // eslint-disable-next-line prefer-rest-params
          (w.clarity!.q = w.clarity!.q || []).push(arguments);
        };
      w.clarity("set", "page", window.location.pathname);
      appendScript(`https://www.clarity.ms/tag/${tags.clarity}`);
    }

    // Cloudflare Web Analytics: beacon with its token.
    if (tags.cloudflare) {
      appendScript(
        "https://static.cloudflareinsights.com/beacon.min.js",
        { "data-cf-beacon": JSON.stringify({ token: tags.cloudflare }) },
        true,
      );
    }

    // Plausible: the script address and domain come from the config.
    if (tags.plausible?.src && tags.plausible?.domain) {
      appendScript(tags.plausible.src, { "data-domain": tags.plausible.domain });
    }
  }, []);

  return null;
}
