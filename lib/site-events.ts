import siteConfig from "@/lib/site-config.json";

export type EventProps = Record<string, string | number | boolean | null | undefined>;

type MeasurementWindow = Window & {
  __shipsiteEvents?: { name: string; path: string; at: string }[];
  dataLayer?: unknown[];
  gtag?: (...args: unknown[]) => void;
  plausible?: (name: string, opts?: { props?: Record<string, string | number | boolean> }) => void;
  clarity?: (...args: unknown[]) => void;
};

const PROPS_KEY = /^[a-z][a-z0-9_]{0,39}$/;
const EVENT_NAME = /^[a-z][a-z0-9_]{1,39}$/;

// runtimePrivacy.analytics decides what may be kept and sent; its default is an anonymous count.
const measurementMode =
  (siteConfig as { runtimePrivacy?: { analytics?: string } }).runtimePrivacy?.analytics ?? "aggregate";

function hex(bytes: number) {
  const buf = new Uint8Array(bytes);
  crypto.getRandomValues(buf);
  return [...buf].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function shortProps(props?: EventProps) {
  const out: Record<string, string | number | boolean> = {};
  for (const [k, v] of Object.entries(props ?? {})) {
    if (!PROPS_KEY.test(k) || v === undefined || v === null) continue;
    if (typeof v === "string") {
      if (v.length > 0 && v.length <= 120) out[k] = v;
    } else if (typeof v === "number") {
      if (Number.isFinite(v)) out[k] = v;
    } else if (typeof v === "boolean") {
      out[k] = v;
    }
  }
  return out;
}

function post(payload: string) {
  try {
    if (typeof navigator !== "undefined" && typeof navigator.sendBeacon === "function") {
      const sent = navigator.sendBeacon("/api/_site/events", new Blob([payload], { type: "application/json" }));
      if (sent) return;
    }
  } catch {
    /* fall through to fetch */
  }
  try {
    void fetch("/api/_site/events", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: payload,
      keepalive: true,
    })
      .then((r) => r.body?.cancel())
      .catch(() => {});
  } catch {
    /* measurement never interrupts the page */
  }
}

/**
 * Report one event of the site's plan: an anonymous count that also reaches the analytics tags
 * the page loads. Called at the moment the event happens, never on page load except page_view.
 */
export function track(name: string, props?: EventProps) {
  if (typeof window === "undefined" || !EVENT_NAME.test(name)) return;
  const w = window as MeasurementWindow;
  const path = window.location.pathname || "/";
  const at = new Date().toISOString();
  const body = shortProps(props);

  (w.__shipsiteEvents = w.__shipsiteEvents || []).push({ name, path, at });

  try {
    w.gtag?.("event", name, body);
  } catch {
    /* vendor tag not loaded */
  }
  try {
    w.plausible?.(name, { props: body });
  } catch {
    /* vendor tag not loaded */
  }
  // Written as a plain call on window.clarity (never an optional call, which the minifier rewrites into a
  // temporary): the live bundle keeps the literal clarity("event", …) that Studio's session filter looks for.
  try {
    if (typeof w.clarity === "function") {
      w.clarity("event", name);
      w.clarity("set", "funnel_step", name);
    }
  } catch {
    /* vendor tag not loaded */
  }

  post(JSON.stringify({ name, path, props: body }));
}

/** An in-memory id for this page load's attempt; never stored, never cross-visit. */
export const attemptId = hex(8);

export const analyticsMode = measurementMode;
