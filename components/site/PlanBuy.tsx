"use client";

import { track } from "@/lib/site-events";

/**
 * A paid plan's call to action: a real checkout link. Payments are live
 * (owner go-live), so every tier for sale carries its own anchor to the
 * site's hosted checkout.
 */
export default function PlanBuy({
  label,
  href,
  product,
  primary,
}: {
  label: string;
  href: string;
  product?: string;
  primary?: boolean;
}) {
  return (
    <a
      className={primary ? "btn btn-primary plan-buy-primary" : "ghost-btn"}
      href={href || "/api/pay/checkout"}
      data-shipsite-checkout
      data-product={product}
      onClick={() => track("checkout", { plan: product || "default", where: "pricing" })}
    >
      {label}
    </a>
  );
}
