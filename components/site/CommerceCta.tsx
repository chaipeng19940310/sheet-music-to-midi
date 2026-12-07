"use client";

// Paid checkout controls are always exported with the page: the anchor stays
// in the markup so the buy entry is visible even before the owner saves the
// Google OAuth client. A click on /api/pay/checkout while sign-in isn't
// connected lands on a readable checkout notice page (never raw JSON), so the
// entry is honest and the single-page converter stays free.
export default function CommerceCta({
  href,
  label,
  className,
  product,
}: {
  href: string;
  label: string;
  className?: string;
  product?: string;
}) {
  return (
    <a className={className} href={href} data-shipsite-checkout data-product={product}>
      {label}
    </a>
  );
}
