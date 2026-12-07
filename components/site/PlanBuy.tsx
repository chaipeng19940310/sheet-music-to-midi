"use client";

/**
 * A paid plan's call to action goes straight to the payment provider's hosted
 * checkout (data-shipsite-checkout). The checkout route asks for sign-in
 * itself, so the control renders always — also in the static export, where a
 * client-fetch gate would leave no checkout control at all.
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
      href={href}
      data-shipsite-checkout
      data-product={product}
    >
      {label}
    </a>
  );
}
