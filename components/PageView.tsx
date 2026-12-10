"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { track } from "@/lib/site-events";

/**
 * Reports the visit itself: one page_view per page the visitor loads, through
 * the site's one event helper (the same call the tool's own actions use), so
 * the owner can see visits beside the key actions. The first view of a visit
 * carries its entrance (no referrer or one from another host) beside a
 * same-host referrer and the campaign source, never a stored visitor id.
 * Renders nothing.
 */
export default function PageView() {
  const pathname = usePathname();
  const first = useRef(true);

  useEffect(() => {
    const opened = first.current;
    first.current = false;
    let host = "";
    const referrer = typeof document !== "undefined" ? document.referrer || "" : "";
    try {
      host = referrer ? new URL(referrer).host : "";
    } catch {
      host = "";
    }
    const entrance = opened && (!referrer || (host.length > 0 && host !== window.location.host));
    const params = new URLSearchParams(window.location.search);
    track("page_view", {
      entrance,
      referrer: entrance ? host : "",
      utm_source: params.get("utm_source") ?? "",
    });
  }, [pathname]);

  return null;
}
