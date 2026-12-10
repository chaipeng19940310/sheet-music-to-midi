"use client";

import { useEffect, useState } from "react";

/**
 * The site's real results count, read from its own event record (/api/_site/results): the scores
 * visitors converted and the MIDI files they downloaded in the last 7 days. The number is what the
 * store holds — a zero is shown as a zero, never replaced by a claim, an estimate or a testimonial.
 * It renders nothing until a number arrives, so the page never shows an invented figure.
 */
type Results = { window_days: number; scores: number; exports: number };

export default function RealResults({ className }: { className?: string }) {
  const [data, setData] = useState<Results | null>(null);

  useEffect(() => {
    let alive = true;
    fetch("/api/_site/results", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error(String(res.status)))))
      .then((body: { ok?: boolean; window_days?: number; scores?: number; exports?: number }) => {
        if (!alive || !body || body.ok !== true) return;
        setData({
          window_days: Number(body.window_days) || 7,
          scores: Number(body.scores) || 0,
          exports: Number(body.exports) || 0,
        });
      })
      .catch(() => {
        /* No number rather than a made-up one: the line stays out of the page. */
      });
    return () => {
      alive = false;
    };
  }, []);

  if (!data) return null;
  const days = data.window_days;
  return (
    <p
      className={className ? `real-results ${className}` : "real-results"}
      data-shipsite-results={String(days)}
      data-scores={String(data.scores)}
      data-exports={String(data.exports)}
    >
      Last {days} days on this site, counted from its own records:{" "}
      <strong>
        {data.scores} {data.scores === 1 ? "score" : "scores"} converted
      </strong>{" "}
      and{" "}
      <strong>
        {data.exports} MIDI {data.exports === 1 ? "file" : "files"} downloaded
      </strong>
      . No estimates, no testimonials we did not collect.
    </p>
  );
}
