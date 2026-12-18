"use client";

import { useEffect, useRef } from "react";
import { requestSampleRun } from "@/lib/sample";
import { freeAllowance, teacherAllowance } from "@/lib/plans";
import { track } from "@/lib/site-events";

/**
 * The free allowance beside the tool, in the plan contract's own numbers
 * (content/pricing.json through lib/plans.ts): what one free project covers
 * and what Teacher adds. This is where the paywall is first visible, so
 * paywall_shown is reported here ("where": "limit") as well as at the result
 * offer, and price_view is reported wherever the price is on screen.
 */
export default function LimitNotice() {
  const ref = useRef<HTMLElement | null>(null);
  const seen = useRef(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const report = () => {
      if (seen.current) return;
      seen.current = true;
      track("paywall_shown", { where: "limit", offer: "teacher" });
      track("price_view", { where: "limit" });
    };
    if (typeof IntersectionObserver === "undefined") {
      report();
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          report();
          io.disconnect();
        }
      },
      { threshold: 0.5 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // Both lines below are the plan contract's own numbers (content/pricing.json
  // through lib/plans.ts): nothing here is typed by hand.
  const offer = teacherAllowance.price
    ? `${teacherAllowance.trialDays ? `${teacherAllowance.trialDays} days free for new customers, then ` : ""}${teacherAllowance.price}`
    : "";

  return (
    <aside className="limit-notice" ref={ref} data-testid="limit-notice" data-paywall="limit">
      <p className="limit-notice__title">What it costs</p>
      <p>
        The free plan includes {freeAllowance.pagesLine}. Hear it, correct it and download the MIDI with no account.
      </p>
      <p>
        <button type="button" className="primary-btn" onClick={requestSampleRun}>
          Try the sample sheet free
        </button>
      </p>
      <p>
        <strong>Teacher: {teacherAllowance.pagesLine}.</strong>{" "}
        {offer
          ? `${offer} — a multi-page score stays in one MIDI file.`
          : "A multi-page score stays in one MIDI file; the plans page has the current price."}
      </p>
      <p className="limit-notice__link">
        <a href="/pricing/">Compare the plans and allowances</a>
      </p>
    </aside>
  );
}
