/**
 * The refund and cancellation line that sits beside an offer, in the words of content/refund_policy.json:
 * 14 days from a charge whose paid allowance is unused, and cancellation at any time from the account
 * with what was paid for staying available to the end of the period already paid.
 */
export default function OfferTerms({ className }: { className?: string }) {
  return (
    <p className={className ? `offer-terms ${className}` : "offer-terms"}>
      Cancel any time from your account; what you paid for stays until the end of the period you paid
      for. Within 14 days of a charge you have not used, ask for a full refund —{" "}
      <a href="/refund-policy/">Refund Policy</a>.
    </p>
  );
}
