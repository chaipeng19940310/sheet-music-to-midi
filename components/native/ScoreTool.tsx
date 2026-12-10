"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import { recognizeScore, scoreToMidi, beatsToLabel, pitchName } from "@/lib/score-engine";
import type { PageScore, NoteEvent } from "@/lib/score-engine";
import { ui } from "@/lib/ui-strings";
import { track } from "@/lib/site-events";
import ResultOffer from "@/components/site/ResultOffer";
import { MidiPlayer } from "./ScoreToolPlayer";

type Phase = "idle" | "working" | "success" | "error";

const PITCH_RE = /^([A-G])([#b]?)(-?\d)$/;

function parsePitch(v: string, fallback: number): number {
  const m = PITCH_RE.exec(v.trim().toUpperCase());
  if (!m) return fallback;
  const base: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  return (Number(m[3]) + 1) * 12 + base[m[1]] + (m[2] === "#" ? 1 : m[2] === "b" ? -1 : 0);
}

export default function ScoreTool({ reason }: { reason?: string }) {
  const [phase, setPhase] = useState<Phase>("idle");
  const [fileName, setFileName] = useState("");
  const [pages, setPages] = useState("1");
  const [parts, setParts] = useState(1);
  const [clefs, setClefs] = useState("treble");
  const [beats, setBeats] = useState(4);
  const [tempo, setTempo] = useState(100);
  const [stage, setStage] = useState(0);
  const [stageText, setStageText] = useState("");
  const [score, setScore] = useState<PageScore[] | null>(null);
  const [selPage, setSelPage] = useState(0);
  const [selPart, setSelPart] = useState(0);
  const [selMeasure, setSelMeasure] = useState(0);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [noScore, setNoScore] = useState("");
  const [dragOver, setDragOver] = useState(false);
  const [job, setJob] = useState<{ pages: PageScore[]; tempo: number; name: string } | null>(null);
  const [exported, setExported] = useState(false);
  const [importAsked, setImportAsked] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const cancelRef = useRef(false);
  const entryRef = useRef<"sample" | "picker" | "drop">("picker");
  const reviewedRef = useRef(false);
  // review_complete: the first time the visitor accepts the recognized notes —
  // by correcting one (edited) or by going straight to the export.
  const markReview = (edited: boolean) => {
    if (reviewedRef.current) return;
    reviewedRef.current = true;
    track("review_complete", { edited });
  };

  const hasFile = fileName.length > 0;
  const ready = hasFile;

  const page = score?.[selPage] ?? null;
  const partData = page?.parts[selPart] ?? [];
  const measures = useMemo(() => {
    const ms: NoteEvent[][] = [];
    for (const nt of partData) {
      const mi = (nt as NoteEvent & { m?: number }).m ?? 0;
      (ms[mi] ||= []).push(nt);
    }
    return ms.length ? ms : [[]];
  }, [partData]);
  const measureNotes = measures[Math.min(selMeasure, measures.length - 1)] ?? [];
  const mLabel = beatsToLabel(beats);

  // Source crop drawn from the same staves/heads the editable events were
  // recognized from (same set the audition and export revise).
  const scoreCrop = useMemo(() => {
    if (!page || !page.staves.length) return null;
    const heads = page.heads.filter((h) => h.part === selPart || selPart >= page.parts.length);
    if (!heads.length) return null;
    const x0 = Math.min(...page.staves.map((s) => s.x0));
    const x1 = Math.max(...page.staves.map((s) => s.x1));
    const yTop = Math.min(...page.staves.map((s) => s.yTop));
    const yBottom = Math.max(...page.staves.map((s) => s.yBottom));
    const pad = 24;
    const w = x1 - x0 + pad * 2;
    const h = yBottom - yTop + pad * 2;
    const flip = (y: number) => pad + (yBottom - y);
    const lines: { x0: number; x1: number; y: number }[] = [];
    for (const s of page.staves) {
      for (let i = 0; i < 5; i++) {
        const y = s.yTop + ((s.yBottom - s.yTop) * i) / 4;
        lines.push({ x0: s.x0 - x0 + pad, x1: s.x1 - x0 + pad, y: flip(y) });
      }
    }
    const mapped = heads.map((n) => ({
      cx: n.x - x0 + pad,
      cy: flip(n.y),
      hit: n.measure === selMeasure,
    }));
    return { w, h, lines, heads: mapped };
  }, [page, selPart, selMeasure]);

  // Audition plays exactly the revisable events of the selected part and
  // measure — the same set the crop marks and the editor edits. Measure 0 so
  // playback starts immediately instead of after empty measures.
  const auditionPages = useMemo<PageScore[]>(() => {
    if (!page) return [];
    return [
      {
        ...page,
        parts: [measureNotes.map((nt) => ({ n: nt.n, t: nt.t, d: nt.d, m: 0 }))],
      },
    ];
  }, [page, measureNotes]);

  const start = useCallback(async () => {
    const file = fileRef.current?.files?.[0];
    if (!file) return;
    track("task_start", { pages, parts });
    cancelRef.current = false;
    setPhase("working");
    setError("");
    setNoScore("");
    setWarnings([]);
    setScore(null);
    try {
      setStage(0);
      setStageText(ui.stagePrep);
      await new Promise((r) => setTimeout(r, 400));
      if (cancelRef.current) return setPhase("idle");
      setStage(1);
      setStageText(ui.stageRead);
      const res = await recognizeScore(file, { pages, parts, clefs, beats, onStage: (s, t) => { setStage(s); setStageText(t); } });
      if (cancelRef.current) return setPhase("idle");
      setStage(2);
      setStageText(ui.stageBuild);
      await new Promise((r) => setTimeout(r, 300));
      setScore(res.pages);
      setSelPage(0);
      setSelPart(0);
      setSelMeasure(0);
      setWarnings(res.pages.flatMap((p) => p.warnings));
      // file_open: the file decoded and a preview exists (not the moment it
      // was picked: a file that cannot be read reports task_failure instead).
      track("file_open", {
        entry: entryRef.current,
        format: (file.name.split(".").pop() || "").toLowerCase(),
        pages: res.pages.length,
      });
      if (!res.pages.length || !res.pages.some((p) => p.parts.some((pt) => pt.length))) {
        // A file that decodes but holds no printed score is not an error: the
        // job ran to its end and reports what it found, so the run completes.
        setNoScore(res.notice ?? ui.errNoNotes);
        track("task_complete", { notes: 0 });
        setPhase("success");
        return;
      }
      setJob({ pages: res.pages, tempo, name: file.name.replace(/\.[^.]+$/, "") || "score" });
      track("task_complete", {
        pages: res.pages.length,
        parts: res.pages[0]?.parts.length ?? parts,
        notes: res.pages.reduce((n, p) => n + p.parts.reduce((m, pt) => m + pt.length, 0), 0),
      });
      setPhase("success");
    } catch (e) {
      setPhase("error");
      setError(e instanceof Error ? e.message : ui.errGeneric);
      track("task_failure", { where: "recognize", reason: e instanceof Error ? e.message.slice(0, 100) : "unknown" });
    }
  }, [pages, parts, clefs, tempo]);

  const download = useCallback(() => {
    if (!job) return;
    const bytes = scoreToMidi(job.pages, job.tempo, job.name, beats);
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([bytes as unknown as BlobPart], { type: "audio/midi" }));
    a.download = `${job.name}-midi.mid`;
    a.click();
    markReview(false);
    setExported(true);
    track("export", { format: "midi", pages: job.pages.length, tempo: job.tempo });
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }, [job, beats]);

  const loadSample = useCallback(async () => {
    try {
      setPhase("idle");
      setError("");
      setNoScore("");
      const res = await fetch("/sample-score.png");
      if (!res.ok) throw new Error(ui.errGeneric);
      const blob = await res.blob();
      const file = new File([blob], "sample-score.png", { type: "image/png" });
      const dt = new DataTransfer();
      dt.items.add(file);
      if (fileRef.current) fileRef.current.files = dt.files;
      setFileName(file.name);
      entryRef.current = "sample";
      await start();
    } catch (e) {
      setPhase("error");
      setError(e instanceof Error ? e.message : ui.errGeneric);
    }
  }, [start]);

  const editNote = useCallback((idx: number, value: string, commit: boolean) => {
    setScore((prev) => {
      if (!prev) return prev;
      const next = JSON.parse(JSON.stringify(prev)) as PageScore[];
      const list = next[selPage]?.parts[selPart];
      const nt = list?.[idx];
      if (!nt) return prev;
      if (commit) nt.n = parsePitch(value, nt.n);
      if (commit) markReview(true);
      (nt as NoteEvent & { m?: number; raw?: string }).raw = value;
      return next;
    });
  }, [selPage, selPart]);

  const notReadyLabel = ui.ctaAdd;
  const readyLabel = ui.ctaRun;

  return (
    <section
      id="converter"
      className="tool-card"
      data-capability="score-to-midi"
      data-operation="tool-spec"
      data-state={phase === "success" ? "success" : phase}
      data-task-reason={reason ?? ""}
    >
      <div className="capability-inputs">
        <div
          className={"drop-zone" + (dragOver ? " drag-over" : "")}
          onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragOver(false);
            const f = e.dataTransfer.files?.[0];
            if (f && fileRef.current) {
              const dt = new DataTransfer();
              dt.items.add(f);
              fileRef.current.files = dt.files;
              setFileName(f.name);
              entryRef.current = "drop";
            }
          }}
        >
          <span aria-hidden="true" className="drop-glyph">♪</span>
          <span className="drop-text">{hasFile ? fileName : ui.dropLabel}</span>
          <span className="drop-hint">{ui.dropHint}</span>
          <input
            ref={fileRef}
            type="file"
            data-tool-input="file"
            data-testid="tool-input-file"
            aria-label="Score file"
            accept=".pdf,.png,.jpg,.jpeg"
            className="visually-hidden-input"
            onChange={(e) => {
              const picked = e.target.files?.[0] ?? null;
              setFileName(picked?.name ?? "");
              if (picked) entryRef.current = "picker";
            }}
          />
          <button type="button" className="ghost-btn" onClick={() => fileRef.current?.click()}>
          {ui.chooseFile}
        </button>
        <button
          type="button"
          className="ghost-btn sample-btn"
          data-testid="tool-sample"
          data-shipsite-example="sample-score.png"
          onClick={() => { void loadSample(); }}
        >
          {ui.trySample}
        </button>
        </div>

        <details className="page-options">
          <summary>{ui.optionsLabel}</summary>
          <div className="options-grid">
            <label>
              {ui.labelPages}
              <input type="text" inputMode="numeric" data-tool-input="pages" data-testid="tool-input-pages" value={pages} onChange={(e) => setPages(e.target.value)} onBlur={() => track("page_confirm", { pages: pages.trim() || "1", entry: entryRef.current })} />
            </label>
            <label>
              {ui.labelParts}
              <input type="number" min={1} max={4} data-tool-input="parts" data-testid="tool-input-parts" value={parts} onChange={(e) => setParts(Math.max(1, Math.min(4, Number(e.target.value) || 1)))} />
            </label>
            <label>
              {ui.labelClefs}
              <input type="text" data-tool-input="clefs" data-testid="tool-input-clefs" value={clefs} onChange={(e) => setClefs(e.target.value)} />
            </label>
            <label>
              {ui.labelBeats}
              <input type="number" min={1} max={16} data-tool-input="beats" data-testid="tool-input-beats" value={beats} onChange={(e) => setBeats(Math.max(1, Math.min(16, Number(e.target.value) || 4)))} />
            </label>
          </div>
        </details>

        <button
          type="button"
          className="primary-btn"
          data-testid="tool-primary"
          data-jtbd-action="recognize-score"
          aria-disabled={!ready}
          onClick={() => { if (ready) void start(); else fileRef.current?.click(); }}
        >
          {ready ? readyLabel : notReadyLabel}
        </button>
      </div>

      {phase === "working" && (
        <div className="capability-moment working" data-testid="tool-working">
          <div className="moment-head">
            <strong>{ui.workingTitle}</strong>
            <button type="button" className="ghost-btn" onClick={() => { cancelRef.current = true; }}>
              {ui.cancel}
            </button>
          </div>
          <progress max={3} value={stage + 1} aria-label="Recognition progress" />
          <p className="stage-line" role="status">{stageText}</p>
        </div>
      )}

      {phase === "error" && (
        <div className="capability-moment error" data-testid="tool-error" data-task-reason={reason ?? "recognize_failed"}>
          <strong>{ui.errorTitle}</strong>
          <p>{error}</p>
          <p className="err-hint">{ui.errKeepEditable}</p>
          <button type="button" className="ghost-btn" onClick={() => { setPhase("idle"); setFileName(""); if (fileRef.current) fileRef.current.value = ""; }}>
            {ui.tryAgain}
          </button>
        </div>
      )}

      {phase === "success" && noScore && (
        <div className="capability-result" data-tool-output data-state="success" data-testid="tool-result">
          <div className="result-meta">
            <p className="result-line">{noScore}</p>
            <button type="button" className="ghost-btn sample-btn" data-testid="tool-sample" onClick={() => { void loadSample(); }}>
              {ui.trySample}
            </button>
          </div>
        </div>
      )}

      {phase === "success" && score && page && (
        <div className="capability-result" data-tool-output data-state="success" data-testid="tool-result">
          <div className="result-meta">
            <p className="result-line">
              {ui.pageWord} {selPage + 1}{page.pageCount ? ` ${ui.ofWord} ${page.pageCount}` : ""}, {ui.measureWord} {selMeasure + 1} · {mLabel}
              {warnings.length > 0 && <span className="warn-inline"> · {warnings[0]}</span>}
            </p>
            {scoreCrop && (
              <svg
                className="source-crop"
                role="img"
                aria-label={`Original notation crop of page ${selPage + 1} with recognized notes marked`}
                viewBox={`0 0 ${Math.ceil(scoreCrop.w)} ${Math.ceil(scoreCrop.h)}`}
                preserveAspectRatio="xMidYMid meet"
              >
                {scoreCrop.lines.map((l, i) => (
                  <line key={i} x1={l.x0} y1={l.y} x2={l.x1} y2={l.y} className="crop-staff" />
                ))}
                {scoreCrop.heads.map((h, i) => (
                  <ellipse
                    key={i}
                    cx={h.cx}
                    cy={h.cy}
                    rx={7}
                    ry={5}
                    className={h.hit ? "crop-head hit" : "crop-head"}
                  />
                ))}
              </svg>
            )}
            <div className="measure-nav">
              <button type="button" className="ghost-btn" onClick={() => setSelMeasure((m) => Math.max(0, m - 1))} aria-label="Previous measure">‹</button>
              <span>{ui.measureWord} {selMeasure + 1} / {measures.length}</span>
              <button type="button" className="ghost-btn" onClick={() => setSelMeasure((m) => Math.min(measures.length - 1, m + 1))} aria-label="Next measure">›</button>
              {page.parts.length > 1 && (
                <label className="part-pick">
                  {ui.labelAuditionPart}
                  <select value={selPart} onChange={(e) => { setSelPart(Number(e.target.value)); setSelMeasure(0); }}>
                    {page.parts.map((pt, i) => (
                      <option key={i} value={i}>
                        {ui.partWord} {i + 1} · {(clefs.split(",")[i] ?? "treble").trim()}
                      </option>
                    ))}
                  </select>
                </label>
              )}
            </div>
          </div>

          {auditionPages.length > 0 && (
            <MidiPlayer pages={auditionPages} tempo={tempo} beats={beats} label={ui.auditionPart} />
          )}

          <div className="graph" aria-hidden="true">
            {measureNotes.map((nt, i) => (
              <b key={i} style={{ transform: `translateY(${Math.max(0, 84 - (nt.n - 55) * 5)}px)` }}>
                {pitchName(nt.n)}
              </b>
            ))}
          </div>

          <div className="note-editor">
            {measureNotes.map((nt, i) => {
              const raw = (nt as NoteEvent & { raw?: string }).raw;
              return (
                <div className="note-row" key={i} data-note data-pitch={pitchName(nt.n)} data-beats={nt.d}>
                  <span className="note-idx">{i + 1}</span>
                  <input
                    aria-label="Pitch"
                    data-testid="tool-note-pitch"
                    value={raw ?? pitchName(nt.n)}
                    onChange={(e) => editNote(i, e.target.value, false)}
                    onKeyDown={(e) => { if (e.key === "Enter") editNote(i, (e.target as HTMLInputElement).value, true); }}
                    onBlur={(e) => editNote(i, e.target.value, true)}
                  />
                  <span className="note-beats">{nt.d} {nt.d === 1 ? ui.beatWord : ui.beatsWord}</span>
                </div>
              );
            })}
          </div>

          <div className="play-strip">
            <MidiPlayer pages={score} tempo={tempo} beats={beats} label={ui.auditionBtn} />
            <label className="tempo-pick">
              {ui.labelTempo}
              <input type="number" min={20} max={280} data-tool-input="tempo" data-testid="tool-input-tempo" value={tempo}
                onChange={(e) => setTempo(Math.max(20, Math.min(280, Number(e.target.value) || 100)))} />
            </label>
            <button type="button" className="primary-btn download-btn" data-testid="tool-download" onClick={download}>
              {ui.downloadBtn}
            </button>
            {exported && !importAsked && (
              <p className="result-line import-ask">
                {ui.importAsk}{" "}
                <button
                  type="button"
                  className="ghost-btn"
                  data-testid="tool-import-yes"
                  onClick={() => {
                    setImportAsked(true);
                    // import_confirm: the visitor reports the import themselves;
                    // a download never implies it.
                    track("import_confirm", { app: "other" });
                  }}
                >
                  {ui.importYes}
                </button>
              </p>
            )}
          </div>
        </div>
      )}

      {phase === "success" && <ResultOffer />}

      <p className="tool-fineprint">{ui.fineprint}</p>
    </section>
  );
}

