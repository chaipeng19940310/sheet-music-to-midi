"use client";

import { useEffect, useState } from "react";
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
  useEffect(() => {
    const reset = () => setOpening(false);
    window.addEventListener("pageshow", reset);
    return () => window.removeEventListener("pageshow", reset);
  }, []);
  const className = fullWidth
    ? "btn btn-primary plan-buy-primary plan-buy-full"
    : primary
      ? "btn btn-primary plan-buy-primary"
      : "ghost-btn";
  const entryOffer = "Start Teacher free for 7 days, then $7.99/month";
  return (
    <>
    {product !== "teacher" && (
      <p className="plan-terms">Entry offer for new customers: {entryOffer}.</p>
    )}
    <a
      className={className}
      href={href || "/api/pay/checkout"}
      data-shipsite-checkout
      data-shipsite-cta
      data-shipsite-moment={moment}
      data-shipsite-offer={product}
      data-product={product}
      onClick={moment === "result" ? undefined : (event) => {
        track("checkout", { plan: product || "default", where: where || "pricing" });
        if (where !== "pricing" || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        if (opening) event.preventDefault();
        else setOpening(true);
      }}
    >
      {product === "teacher" ? entryOffer : label}
    </a>
    {opening && <p className="plan-terms" role="status">Opening secure checkout…</p>}
    </>
  );
}
