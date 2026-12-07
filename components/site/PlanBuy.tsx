"use client";

import { useEffect, useState } from "react";

const COMING_SOON =
  "Paid plans are coming soon — sign-in isn't connected on this site yet. Converting pages is free now, no account needed.";

/**
 * A paid plan's buy control renders from sign-in readiness (GET /api/auth/config):
 * while Google sign-in is not connected the plan honestly shows as coming soon,
 * with no checkout control, and once it is connected the control goes straight
 * to the payment provider's hosted checkout.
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
  const [ready, setReady] = useState<boolean | null>(null);

  useEffect(() => {
    let alive = true;
    fetch("/api/auth/config", { headers: { Accept: "application/json" } })
      .then((r) => r.json())
      .then((d) => {
        if (alive) setReady(Boolean(d && d.sign_in_ready));
      })
      .catch(() => {
        if (alive) setReady(false);
      });
    return () => {
      alive = false;
    };
  }, []);

  if (ready === null) return null;
  if (!ready) return <p className="plan-terms">{COMING_SOON}</p>;
  return (
    <a
      className={primary ? "btn btn-primary" : "ghost-btn"}
      href={href}
      data-shipsite-checkout
      data-product={product}
    >
      {label}
    </a>
  );
}
