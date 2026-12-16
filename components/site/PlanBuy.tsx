"use client";

import { useEffect, useState } from "react";
import { planCta } from "@/lib/plans";
import { track } from "@/lib/site-events";

/**
 * A paid plan's call to action: a real checkout link. Payments are live
 * (owner go-live), so every tier for sale carries its own anchor to the
 * site's hosted checkout. The selling funnel reads the data-shipsite-cta
 * marks, so every offer's click carries its moment and offer id.
 */
export default function PlanBuy({
  label,
  href,
  product,
  primary,
  moment,
  where,
  fullWidth,
}: {
  label: string;
  href: string;
  product?: string;
  primary?: boolean;
  moment?: string;
  where?: string;
  fullWidth?: boolean;
}) {
  const [opening, setOpening] = useState(false);
  // The buy control is always a real anchor to the site's hosted checkout. A
  // product id outside the pricing contract must never render an anchor with
  // no href (a click that goes nowhere) nor crash the page: it falls back to
  // the caller's own checkout href.
  let checkoutHref = href;
  if (product) {
    try {
      checkoutHref = planCta(product).href;
    } catch {
      // keep the caller's href
    }
  }
  useEffect(() => {
    const reset = () => setOpening(false);
    window.addEventListener("pageshow", reset);
    return () => window.removeEventListener("pageshow", reset);
  }, []);
  useEffect(() => {
    if (!opening) return;
    const timer = window.setTimeout(() => setOpening(false), 8000);
    return () => clearTimeout(timer);
  }, [opening]);
  const className = fullWidth
    ? "btn btn-primary plan-buy-primary plan-buy-full"
    : primary
      ? "btn btn-primary plan-buy-primary"
      : "ghost-btn";
  return (
    <>
    <a
      className={className}
      href={checkoutHref}
      data-shipsite-checkout
      data-shipsite-cta
      data-shipsite-moment={moment}
      data-shipsite-offer={product}
      data-product={product}
      onClick={moment === "result" ? undefined : (event) => {
        track("checkout", { plan: product || "default", where: where || "pricing" });
        if (where !== "pricing" || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        setOpening(true);
      }}
    >
      {label}
    </a>
    {opening && <p className="plan-terms" role="status">Opening secure checkout…</p>}
    </>
  );
}
