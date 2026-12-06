"use client";

import { useState } from "react";

/** Monthly / yearly switch: only one set is visible at a time, both sets stay in the HTML. */
export default function BillingToggle({ monthly, yearly }: { monthly: React.ReactNode; yearly: React.ReactNode }) {
  const [period, setPeriod] = useState<"monthly" | "yearly">("monthly");
  return (
    <>
      <div className="billing-toggle" role="group" aria-label="Billing period">
        <button type="button" aria-pressed={period === "monthly"} onClick={() => setPeriod("monthly")}>
          Monthly
        </button>
        <button type="button" aria-pressed={period === "yearly"} onClick={() => setPeriod("yearly")}>
          Yearly
        </button>
      </div>
      <div hidden={period !== "monthly"}>{monthly}</div>
      <div hidden={period !== "yearly"}>{yearly}</div>
    </>
  );
}
