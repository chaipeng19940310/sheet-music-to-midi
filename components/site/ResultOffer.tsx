"use client";

import { planCta } from "@/lib/plans";
import { useEffect, useRef } from "react";
import { track } from "@/lib/site-events";
import OfferTerms from "./OfferTerms";
import PlanBuy from "./PlanBuy";

/**
 * The paywall moment the plan puts at the result (conversion_design.paywall.moment
 * = "result"): under a finished score the visitor is offered the plan that carries
 * the work past one page. The funnel reads the data-shipsite-paywall mark, and the
 * events are reported here so the conversion agent sees the step.
 */
export default function ResultOffer() {
  const priceReported = useRef(false);
  useEffect(() => {
    if (priceReported.current) return;
    priceReported.current = true;
    track("price_view", { where: "result", offer: "teacher" });
  }, []);
  return (
    <aside
      className="result-offer"
      data-shipsite-paywall
      data-shipsite-moment="result"
      data-shipsite-offer="teacher"
      aria-label="Teacher plan"
    >
      <h3>Keep your next score together with Teacher</h3>
      <p className="result-offer__line">
        Convert up to 10 pages per project and 60 pages a month, then export one MIDI file.
        The trial is for new customers only.
      </p>
      <PlanBuy
        label={planCta("teacher").label}
        href={planCta("teacher").href}
        product="teacher"
        primary
        fullWidth
        moment="result"
        where="result"
      />
      <p className="result-offer__compare">
        <a href="/pricing/">Compare the plans and allowances</a>
      </p>
      <OfferTerms className="result-offer__terms" />
    </aside>
  );
}
