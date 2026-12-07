"use client";

import { useEffect, useState } from "react";

// Paid checkout controls render only once /api/auth/config reports sign-in
// ready. Until the owner saves the Google OAuth client, every paid entry
// honestly shows "coming soon" and no buy control ships in the page.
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
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let alive = true;
    fetch("/api/auth/config")
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        if (alive && j && j.sign_in_ready === true) setReady(true);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);
  if (!ready) {
    return (
      <span className="plan-terms">
        Paid plans are coming soon — sign-in isn&apos;t connected on this site yet. The
        single-page converter stays free.
      </span>
    );
  }
  return (
    <a className={className} href={href} data-shipsite-checkout data-product={product}>
      {label}
    </a>
  );
}
