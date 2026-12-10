"use client";

import { useEffect } from "react";
import { track } from "@/lib/site-events";

/**
 * Reports first_paid_use when a paid plan's lane first runs on this browser after a
 * purchase: the plan the buyer holds, read from the site's own plan answer. Free plan
 * visits report nothing, and a plan reports once per browser.
 */
export default function PaidUse() {
  useEffect(() => {
    let live = true;
    fetch("/api/pay/plan", { credentials: "same-origin" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!live || !data) return;
        const plan = String(data.plan || data.tier || "free");
        if (!plan || plan === "free") return;
        const key = `shipsite:first_paid_use:${plan}`;
        try {
          if (window.localStorage.getItem(key)) return;
          window.localStorage.setItem(key, "1");
        } catch {
          // A browser with storage blocked still reports the event.
        }
        track("first_paid_use", { plan });
      })
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, []);
  return null;
}
