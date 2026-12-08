"use client";

/**
 * A paid plan's call to action goes straight to the payment provider's hosted
 * checkout (data-shipsite-checkout). The checkout route asks for sign-in
 * itself, so the control renders always — also in the static export, where a
 * client-fetch gate would leave no checkout control at all.
 *
 * While the site launches free first (owner decision: paid plans are "coming
 * soon"), the anchor stays in the markup with its checkout href, but is
 * styled as a coming-soon note, not a buy button, and does not navigate.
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
      <a
        className="plan-cta-soon"
        href={href}
        data-shipsite-checkout
        data-product={product}
        aria-disabled="true"
        onClick={(e) => e.preventDefault()}
        title="Paid plans are coming soon"
      >
        <span className="soon-tag">Coming soon</span>
        <span className="soon-label">{label}</span>
      </a>
    );
  }
  return (
    <a
      className={primary ? "btn btn-primary plan-buy-primary" : "ghost-btn"}
      href={href}
      data-shipsite-checkout
      data-product={product}
    >
      {label}
    </a>
  );
}
