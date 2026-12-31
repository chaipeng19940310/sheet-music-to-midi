"use client";

import { createContext, useContext, useState } from "react";

const Yearly = createContext(false);

export function Period({ annual = false, children }: { annual?: boolean; children: React.ReactNode }) {
  return <span hidden={useContext(Yearly) !== annual}>{children}</span>;
}

export default function BillingToggle({ children }: { children: React.ReactNode }) {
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
      <Yearly.Provider value={period === "yearly"}>{children}</Yearly.Provider>
    </>
  );
}
