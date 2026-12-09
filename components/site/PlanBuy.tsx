"use client";

/**
 * A paid plan's call to action. While the site launches free first (owner
 * decision: paid plans are "coming soon", nothing is buyable today), the CTA
 * renders as a non-anchor coming-soon block plus a link to the free tool —
 * no checkout control, no /api/pay route in the markup.
 */
export default function PlanBuy({ label }: { label: string }) {
  return (
    <div className="plan-cta-soon">
      <span className="soon-tag">Coming soon</span>
      <span className="soon-label">{label}</span>
      <a className="ghost-btn" href="/#converter">Use it free now</a>
    </div>
  );
}
