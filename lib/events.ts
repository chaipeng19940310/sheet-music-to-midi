// Site event helper: one function every feature calls at the moment the
// event happens. Records into window.__shipsiteEvents, forwards to the
// analytics vendors when their tags are loaded, and posts to the Worker's
// /api/_site/events route (D1 shipsite_events).
export type EventProps = Record<string, string | number | boolean | undefined>;

declare global {
  interface Window {
    __shipsiteEvents?: { name: string; path: string; at: number }[];
    gtag?: (...args: unknown[]) => void;
    plausible?: (name: string, opts?: { props?: EventProps }) => void;
    clarity?: (...args: unknown[]) => void;
  }
}

const NAME_RE = /^[a-z][a-z0-9_]{1,39}$/;

export const EVENT_NAMES = [
  "task_start",
  "task_complete",
  "export",
  "checkout",
  "purchase",
  "file_open",
  "page_confirm",
  "review_complete",
  "import_confirm",
  "task_failure",
  "page_view",
] as const;

function send(body: string) {
  try {
    const blob = new Blob([body], { type: "application/json" });
    if (navigator.sendBeacon && navigator.sendBeacon("/api/_site/events", blob)) return;
    void fetch("/api/_site/events", {
      method: "POST",
      keepalive: true,
      headers: { "Content-Type": "application/json" },
      body,
    }).catch(() => {});
  } catch {
    /* measurement must never break the feature */
  }
}

export function track(name: string, props: EventProps = {}) {
  if (typeof window === "undefined" || !NAME_RE.test(name)) return;
  const path = window.location.pathname;
  (window.__shipsiteEvents = window.__shipsiteEvents || []).push({ name, path, at: Date.now() });
  try {
    window.gtag?.("event", name, props);
    window.plausible?.(name, { props });
    window.clarity?.("event", name);
  } catch {
    /* vendor not loaded */
  }
  send(JSON.stringify({ name, path, props }));
}

export function trackPageView() {
  if (typeof window === "undefined") return;
  const ref = document.referrer || "";
  const sameSite = ref && new URL(ref, window.location.href).host === window.location.host;
  const nav = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
  const entrance = Boolean(ref && !sameSite) || (nav ? nav.type !== "reload" && nav.type !== "back_forward" : true);
  const params = new URLSearchParams(window.location.search);
  const props: EventProps = entrance ? { entrance: true } : {};
  if (ref) props.referrer = new URL(ref).host;
  const utm = params.get("utm_source");
  if (utm) props.utm_source = utm;
  track("page_view", props);
}
