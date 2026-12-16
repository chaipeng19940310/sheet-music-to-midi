"use client";

import { useMemo, useState } from "react";
import { content } from "@/lib/content";
import PlanBuy from "@/components/site/PlanBuy";
import { planCta } from "@/lib/plans";

type Option = { id: string; title: string; terms: string };

const OPTIONS: Option[] = [
  { id: "teacher", title: "Teacher", terms: "7 days free for new customers, then $7.99/month. Cancel before the trial ends to avoid the charge." },
  { id: "teacher-year", title: "Teacher (yearly)", terms: "$79 a year." },
  { id: "studio", title: "Studio", terms: "$14.99 a month." },
  { id: "studio-year", title: "Studio (yearly)", terms: "$149 a year." },
];

export default function CheckoutReview() {
  const [selected, setSelected] = useState("teacher");
  const chosen = useMemo(() => OPTIONS.find((o) => o.id === selected)!, [selected]);

  return (
    <>
      <div className="checkout-review">
        <fieldset style={{ border: "none", margin: 0, padding: 0, display: "grid", gap: 10 }}>
          <legend style={{ fontWeight: 700, padding: 0, marginBottom: 6 }}>Plan and billing period</legend>
          {OPTIONS.map((o) => (
            <label key={o.id} className="checkout-option">
              <input
                type="radio"
                name="plan"
                value={o.id}
                checked={selected === o.id}
                onChange={() => setSelected(o.id)}
              />
              <span>
                <span className="co-title">{o.title}</span>
                <p className="co-terms">{o.terms}</p>
              </span>
            </label>
          ))}
        </fieldset>
        <PlanBuy
          href={planCta(selected).href}
          label={`Continue to checkout — ${chosen.title}`}
          product={selected}
          moment="checkout"
          where="checkout"
          fullWidth
        />
      </div>
    </>
  );
}

export function useCheckoutCopy() {
  return content("checkout");
}
