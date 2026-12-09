"use client";

/**
 * A paid plan's call to action. While the site launches free first (owner
 * decision: paid plans are "coming soon", nothing is buyable today), the CTA
 * renders as a non-anchor coming-soon block plus a link to the free tool —
 * no checkout control, no /api/pay route in the markup.
 */
export default function PlanBuy({
  label,
  href,
  product,
  primary,
  soon,
}: {
  label: string;
  href: string;
  product?: string;
  primary?: boolean;
  soon?: boolean;
}) {
  if (soon) {
    return (
      <div className="plan-cta-soon">
        <span className="soon-tag">Coming soon</span>
        <span className="soon-label">{label}</span>
        <a className="ghost-btn" href="/#converter">Use it free now</a>
      </div>
    );
  }
  return (
    <a
      className={primary ? "btn btn-primary plan-buy-primary" : "ghost-btn"}
      href={href || "#"}
      data-shipsite-checkout
      data-product={product}
    >
      {label}
    </a>
  );
}
