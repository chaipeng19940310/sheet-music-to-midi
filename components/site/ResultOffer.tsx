"use client";

import { useEffect } from "react";
import { track } from "@/lib/site-events";
import OfferTerms from "./OfferTerms";
import PlanBuy from "./PlanBuy";
import RealResults from "./RealResults";

/**
 * The paywall moment the plan puts at the result (conversion_design.paywall.moment
 * = "result"): under a finished score the visitor is offered the plan that carries
 * the work past one page. The funnel reads the data-shipsite-paywall mark, and the
 * events are reported here so the conversion agent sees the step.
 */
export default function ResultOffer() {
  useEffect(() => {
    track("paywall_shown", { where: "result", offer: "teacher" });
    track("price_view", { where: "result" });
  }, []);
  return (
    <aside
      className="result-offer"
      data-shipsite-paywall
      data-shipsite-moment="result"
      data-shipsite-offer="teacher"
      aria-label="Teacher plan"
    >
      <h3>Converting a whole score?</h3>
      <p className="result-offer__line">
        Teacher holds 10 pages per project and 60 pages a month, and exports the pages you have
        checked as one MIDI file — $7.99/month.
      </p>
      <PlanBuy
        label="Start Teacher free for 7 days, then $7.99/month"
        href="/api/pay/checkout?plan=teacher&trial=1"
        product="teacher"
        primary
        fullWidth
        moment="result"
        where="result"
      />
      <OfferTerms className="result-offer__terms" />
      <RealResults className="result-offer__results" />
      <p className="result-offer__note">
        Studio $14.99/month, save $30.88 a year, if you work through longer scores ·{" "}
        <a href="/pricing/">compare all plans</a>
      </p>
    </aside>
  );
}
