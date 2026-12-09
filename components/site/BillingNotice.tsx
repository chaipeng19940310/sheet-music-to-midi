"use client";

import { useEffect, useState } from "react";

const NOTICES: Record<string, string> = {
  signin:
    "To manage or cancel your subscription, sign in with the account you bought it with — the button below then opens your billing portal.",
  notfound:
    "We couldn't find a subscription on your account yet. If you subscribed just now, try again in a moment, or reach us on the contact page.",
  unavailable:
    "The billing portal isn't connected on this site yet. To manage or cancel your subscription, please reach us on the contact page.",
};

export default function BillingNotice() {
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    const state = new URLSearchParams(window.location.search).get("billing");
    if (state && NOTICES[state]) setMessage(NOTICES[state]);
  }, []);

  if (!message) return null;
  return (
    <p role="status" style={{ maxWidth: "68ch", margin: "14px auto 0", fontWeight: 600 }}>
      {message}
    </p>
  );
}
