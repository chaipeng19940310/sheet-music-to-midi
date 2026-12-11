"use client";

import { useEffect, useMemo, useState } from "react";
import { recognizeScore, pitchName } from "@/lib/score-engine";
import type { NoteEvent, PageScore } from "@/lib/score-engine";
import { cropModel, groupMeasures } from "@/lib/score-view";
import { SAMPLE_SRC, requestSampleRun } from "@/lib/sample";

/**
 * The home page's real-sample section: the site's own sample page is read here
 * by the same engine the tool uses, and what it reads is shown beside it. No
 * count, note or file is written into the copy — every number below comes from
 * that run, and the button runs the same sample in the tool so the visitor can
 * hear the notes and download the real MIDI.
 */

const NO_NOTES: NoteEvent[] = [];
const FALLBACK_ERROR = "This browser could not read the sample page.";

type ReadState =
  | { phase: "reading" }
  | { phase: "ok"; pages: PageScore[] }
  | { phase: "error"; message: string };

export default function SampleRun() {
  const [read, setRead] = useState<ReadState>({ phase: "reading" });

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const res = await fetch(SAMPLE_SRC);
        if (!res.ok) throw new Error(FALLBACK_ERROR);
        const blob = await res.blob();
        const file = new File([blob], "sample-score.png", { type: blob.type || "image/png" });
        const out = await recognizeScore(file, { pages: "1", parts: 1, clefs: "treble", beats: 4 });
        if (!alive) return;
        const hasNotes = out.pages.some((p) => p.parts.some((pt) => pt.length > 0));
        if (!out.pages.length || !hasNotes) {
          setRead({ phase: "error", message: out.notice ?? "The sample page held no notes this browser could read." });
          return;
        }
        setRead({ phase: "ok", pages: out.pages });
      } catch (e) {
        if (alive) setRead({ phase: "error", message: e instanceof Error ? e.message : FALLBACK_ERROR });
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  const page = read.phase === "ok" ? read.pages[0] ?? null : null;
  const part = page?.parts[0] ?? NO_NOTES;
  const measures = useMemo(() => groupMeasures(part), [part]);
  const crop = useMemo(() => cropModel(page, 0, 0), [page]);
  const notes =
    read.phase === "ok" ? read.pages.reduce((n, p) => n + p.parts.reduce((m, pt) => m + pt.length, 0), 0) : 0;

  return (
    <div className="sample-run" data-sample-read={read.phase}>
      <figure>
        <img
          src={SAMPLE_SRC}
          alt="The site's own sample score page: printed staff notation"
          loading="lazy"
          decoding="async"
        />
        <figcaption>
          The site&rsquo;s own sample page — the same image the tool&rsquo;s &ldquo;Try the sample score&rdquo; button
          loads.
        </figcaption>
      </figure>

      <div className="sample-read">
        {read.phase === "reading" && (
          <p className="sample-status" role="status">
            Reading the sample page in this browser…
          </p>
        )}
        {read.phase === "error" && (
          <p className="sample-status" role="status">
            {read.message} The tool can still try it.
          </p>
        )}
        {read.phase === "ok" && page && (
          <>
            <p className="sample-status" role="status">
              {notes} {notes === 1 ? "note" : "notes"} in {measures.length}{" "}
              {measures.length === 1 ? "measure" : "measures"}, read from the page as printed. The crop below is drawn
              from the same staves and note heads the tool edits and plays.
            </p>
            {crop && (
              <svg
                className="source-crop sample-crop"
                role="img"
                aria-label="The sample page's staves with the recognized note heads marked"
                viewBox={`0 0 ${Math.ceil(crop.w)} ${Math.ceil(crop.h)}`}
                preserveAspectRatio="xMidYMid meet"
              >
                {crop.lines.map((l, i) => (
                  <line key={i} x1={l.x0} y1={l.y} x2={l.x1} y2={l.y} className="crop-staff" />
                ))}
                {crop.heads.map((h, i) => (
                  <ellipse key={i} cx={h.cx} cy={h.cy} rx={7} ry={5} className={h.hit ? "crop-head hit" : "crop-head"} />
                ))}
              </svg>
            )}
            <div className="sample-measures">
              {measures.map((list, i) => (
                <div className="sample-measure" key={i}>
                  <p className="sample-measure__title">Measure {i + 1}</p>
                  <p className="sample-measure__notes">
                    {list.map((nt, j) => (
                      <span className="sample-note" key={j}>
                        {pitchName(nt.n)}{" "}
                        <small>
                          {nt.d} {nt.d === 1 ? "beat" : "beats"}
                        </small>
                      </span>
                    ))}
                  </p>
                </div>
              ))}
            </div>
          </>
        )}

        <button type="button" className="primary-btn" data-testid="sample-run" onClick={requestSampleRun}>
          Run this sample in the tool
        </button>
        <p className="sample-hint">
          This loads the same sample into the tool above: play it, correct any pitch by measure and part, then download
          the MIDI file.
        </p>
      </div>
    </div>
  );
}
