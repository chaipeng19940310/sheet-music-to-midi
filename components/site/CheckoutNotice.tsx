"use client";

import { useEffect, useState } from "react";

const NOTICES: Record<string, string> = {
  unavailable:
    "Signing in with Google isn't connected on this site yet, so checkout can't start. Please try again later or use the contact page to reach us.",
  checkoutUnavailable: "Secure checkout could not open. Please try again or contact us if the problem continues.",
  checkoutBusy: "Too many checkout attempts. Please wait a few minutes and try again.",
  trialUsed: "This account has already started a Teacher trial. The free trial is only for new customers.",
  canceled:
    "Checkout was canceled — you have not been charged. You can pick a plan again any time.",
  error:
    "Signing in with Google did not finish. Please try again — if it keeps failing, reach us on the contact page.",
};

export default function CheckoutNotice({ signInOnly = false }: { signInOnly?: boolean }) {
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    const param = new URLSearchParams(window.location.search);
    const state = param.get("signin") ?? (!signInOnly
      ? param.get("checkout") ?? (param.has("canceled") ? "canceled" : null)
      : null);
    if (state && NOTICES[state]) setMessage(NOTICES[state]);
  }, [signInOnly]);

  if (!message) return null;
  return (
    <p role="status" style={{ maxWidth: "68ch", marginTop: 14, fontWeight: 600 }}>
      {message}
    </p>
  );
}
