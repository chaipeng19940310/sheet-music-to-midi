"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { recognizeScore, scoreToMidi, beatsToLabel, pitchName } from "@/lib/score-engine";
import type { PageScore, NoteEvent } from "@/lib/score-engine";
import { ui } from "@/lib/ui-strings";
import { freeAllowance } from "@/lib/plans";
import { track } from "@/lib/site-events";
import { cropModel, groupMeasures } from "@/lib/score-view";
import { SAMPLE_RUN_EVENT, SAMPLE_SRC } from "@/lib/sample";
import ResultOffer from "@/components/site/ResultOffer";
import { scoreXml } from "@/lib/score-engine";
import { MidiPlayer } from "./ScoreToolPlayer";

type EditableNote = NoteEvent & { m?: number; raw?: string };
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
  useEffect(() => {
    if (phase === "success") document.querySelector(".tool-card")?.scrollIntoView({block:"start", behavior:"instant"});
  }, [phase]);
  const [selected, setSelected] = useState<{ file: File; entry: "sample" | "picker" | "drop" } | null>(null);
  const fileName = selected?.file.name ?? "";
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
  const [sampleResult, setSampleResult] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [outputName, setOutputName] = useState("score");
  const [exported, setExported] = useState(false);
  const [importAsked, setImportAsked] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const sampleButtonRef = useRef<HTMLButtonElement>(null);
  const jobRef = useRef<AbortController | null>(null);
  const reviewedRef = useRef(false);
  // review_complete: the first time the visitor accepts the recognized notes —
  // by correcting one (edited) or by going straight to the export.
  const markReview = (edited: boolean) => {
    if (reviewedRef.current) return;
    reviewedRef.current = true;
    if (!sampleResult) track("review_complete", { edited });
  };

  const hasFile = fileName.length > 0;
  const ready = hasFile;

  const page = score?.[selPage] ?? null;
  const partData = page?.parts[selPart] ?? [];
  const measures = useMemo(() => groupMeasures(partData), [partData]);
  const measureNotes = measures[Math.min(selMeasure, measures.length - 1)] ?? [];
  const mLabel = beatsToLabel(beats);

  // Source crop drawn from the same staves/heads the editable events were
  // recognized from (same set the audition and export revise).
  const scoreCrop = useMemo(() => cropModel(page, selPart, selMeasure), [page, selPart, selMeasure]);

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

  const begin = useCallback((message: string) => {
    jobRef.current?.abort();
    const job = new AbortController();
    jobRef.current = job;
    setPhase("working");
    setStage(0);
    setStageText(message);
    setError("");
    return job;
  }, []);

  useEffect(() => () => jobRef.current?.abort(), []);

  const start = useCallback(async (file: File, entry: "sample" | "picker" | "drop", job = begin(ui.stagePrep)) => {
    if (entry === "sample") track("example_run", { entry });
    try {
      setStage(1);
      setStageText(ui.stageRead);
      const res = await recognizeScore(file, { pages, parts, clefs, beats, signal: job.signal, onStage: (s, t) => {
        if (!job.signal.aborted) { setStage(s); setStageText(t); }
      } });
      job.signal.throwIfAborted();
      setStage(2);
      setStageText(ui.stageBuild);
      if (!res.pages.some(p => p.parts.some(pt => pt.length))) {
        throw new Error("No notes recognized");
      }
      setSampleResult(entry === "sample");
      reviewedRef.current = false;
      setExported(false);
      setImportAsked(false);
      setExportError(false);
      setScore(res.pages);
      setSelPage(0);
      setSelPart(0);
      setSelMeasure(0);
      setWarnings(res.pages.flatMap((p) => p.warnings));
      // file_open: the file decoded and a preview exists (not the moment it
      // was picked: a file that cannot be read reports task_failure instead).
      if (entry !== "sample") track("file_open", {
        entry,
        format: (file.name.split(".").pop() || "").toLowerCase(),
        pages: res.pages.length,
      });
      setOutputName(file.name.replace(/\.[^.]+$/, "") || "score");
      setPhase("success");
    } catch (e) {
      if (job.signal.aborted) return;
      setPhase("error");
      setError(e instanceof Error ? e.message : ui.errGeneric);
      if (entry !== "sample") track("convert_fail", { where: "recognize", entry });
    } finally {
      if (jobRef.current === job) jobRef.current = null;
    }
  }, [begin, pages, parts, clefs, beats]);

  const [exportError, setExportError] = useState(false);
  const download = async (xml = false) => {
    setExportError(false);
    try {
      if (!score) return;
      const bytes = await (xml ? scoreXml(score,tempo,beats,clefs) : scoreToMidi(score, tempo, outputName, beats));
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([bytes as unknown as BlobPart], { type: xml ? "application/vnd.recordare.musicxml+xml" : "audio/midi" }));
      a.download = xml ? `${outputName}.musicxml` : `${outputName}-midi.mid`;
      a.click();
      markReview(false);
      setExported(true);
      if (!sampleResult) track("export", { format: xml ? "musicxml" : "midi", pages: score.length, tempo });
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    } catch { setExportError(true); }
  };

  const loadSample = useCallback(async () => {
    const job = begin("Loading sample score…");
    const fetchJob = new AbortController();
    const cancelFetch = () => fetchJob.abort();
    job.signal.addEventListener("abort", cancelFetch, { once: true });
    const timer = setTimeout(() => fetchJob.abort(new Error("The sample score took too long to load. Please try again.")), 8000);
    let file: File;
    try {
      const res = await fetch(SAMPLE_SRC, { signal: fetchJob.signal });
      if (!res.ok) throw new Error("Could not load the sample score. Please try again.");
      file = new File([await res.blob()], "sample-score.png", { type: "image/png" });
      job.signal.throwIfAborted();
    } catch (e) {
      if (jobRef.current === job) jobRef.current = null;
      if (!job.signal.aborted) {
        const reason = fetchJob.signal.reason ?? e;
        setPhase("error");
        setError(reason instanceof Error ? reason.message : ui.errGeneric);
      }
      return;
    } finally {
      clearTimeout(timer);
      job.signal.removeEventListener("abort", cancelFetch);
    }
    setSelected({ file, entry: "sample" });
    await start(file, "sample", job);
  }, [begin, start]);

  // The home page's real-sample section runs the same sample through this one
  // implementation, so its button opens exactly what the tool reads.
  useEffect(() => {
    const run = () => {
      // The task observer associates sample clicks with their enclosing tool.
      sampleButtonRef.current?.click();
    };
    window.addEventListener(SAMPLE_RUN_EVENT, run);
    return () => window.removeEventListener(SAMPLE_RUN_EVENT, run);
  }, [loadSample]);

  const updatePart = (edit: (list: EditableNote[]) => EditableNote[]) => {
    setScore((prev) => prev?.map((pg, pi) => pi !== selPage ? pg : {
      ...pg,
      parts: pg.parts.map((list, index) => index === selPart ? edit(list) : list),
    }) ?? prev);
  };

  const editNote = (idx: number, value: string, commit: boolean) => {
    updatePart((list) => {
      let row = 0;
      return list.map((note) => {
        if ((note.m ?? 0) !== selMeasure || row++ !== idx) return note;
        return commit
          ? { ...note, n: parsePitch(value, note.n), raw: undefined }
          : { ...note, raw: value };
      });
    });
    if (commit) markReview(true);
  };

  const addNote = () => {
    updatePart((list) => {
      let lastIndex = list.length - 1;
      while (lastIndex >= 0 && (list[lastIndex].m ?? 0) !== selMeasure) lastIndex--;
      const last = list[lastIndex];
      const end = last ? last.t + last.d : 0;
      const remaining = beats - end;
      if (remaining > 0) {
        return [...list, { n: 60, m: selMeasure, t: end, d: Math.min(1, remaining) }];
      }

      // Split the last note in a full bar so later bars keep their timing.
      const duration = last.d / 2;
      return list.flatMap((event, index) => index === lastIndex
        ? [{ ...event, d: duration }, { n: 60, m: selMeasure, t: last.t + duration, d: duration }]
        : [event]);
    });
    markReview(true);
  };

  const notReadyLabel = ui.ctaAdd;
  const readyLabel = ui.ctaRun;

  return (
    <section
      className="tool-card"
      data-capability="score"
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
            if (f) setSelected({ file: f, entry: "drop" });
          }}
        >
          <span aria-hidden="true" className="drop-glyph">♪</span>
          <span className="drop-text">{hasFile ? fileName : ui.dropLabel}</span>
          <span className="drop-hint">{ui.dropHint}</span>
          <span className="drop-hint">{freeAllowance.perProject} free per project</span>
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
              if (picked) setSelected({ file: picked, entry: "picker" });

            }}
          />
          <button id="score-picker" type="button" className="ghost-btn" onClick={() => fileRef.current?.click()}>
          {ui.chooseFile}
        </button>
        <button
          type="button"
          ref={sampleButtonRef}
          className="ghost-btn sample-btn"
          data-shipsite-sample="" data-testid="tool-sample"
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
              <input type="text" inputMode="numeric" data-tool-input="pages" data-testid="tool-input-pages" value={pages} onChange={(e) => setPages(e.target.value)} onBlur={() => track("page_confirm", { pages: pages.trim() || "1", entry: selected?.entry ?? "picker" })} />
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

        <div className="ss-action">
          <button
            type="button"
            className="primary-btn"
            data-shipsite-sample={selected?.entry === "sample" ? "" : undefined}
            data-testid="tool-primary"
            data-jtbd-action="recognize-score"
            data-tool-primary
            disabled={phase === "working"}
            onClick={() => { if (selected && ready) void start(selected.file, selected.entry); else fileRef.current?.click(); }}
          >
            {ready ? readyLabel : notReadyLabel}
          </button>
        </div>
      </div>

      {phase === "working" && (
        <div className="capability-moment working" data-testid="tool-working">
          <div className="moment-head">
            <strong>{ui.workingTitle}</strong>
            <button type="button" className="ghost-btn" onClick={() => {
              jobRef.current?.abort();
              jobRef.current = null;
              setPhase("idle");
            }}>
              {ui.cancel}
            </button>
          </div>
          <progress max={3} value={stage + 1} aria-label="Recognition progress" />
          <p className="stage-line" role="status">{stageText}</p>
        </div>
      )}

      <div hidden={phase !== "error"} translate="yes">
        <div className="capability-moment error" role="alert" data-testid="tool-error" data-task-reason={reason ?? "recognize_failed"}>
          <strong>{ui.errorTitle}</strong>
          <p hidden={!!error && !/printed staff|printed music|no notes/i.test(error)}>No notes were recognized. Upload a PDF, PNG or JPEG with clear printed staff notation. Photograph the page straight on in even light. For MusicXML, export a PDF from your notation software first.</p>
          {error && !/printed staff|printed music|no notes/i.test(error) && <p>{error}</p>}
          <p className="err-hint">{ui.errKeepEditable}</p>
          <button type="button" className="ghost-btn" data-shipsite-sample={selected?.entry === "sample" ? "" : undefined} onClick={() => selected ? void start(selected.file, selected.entry) : fileRef.current?.click()}>
            {ui.tryAgain}
          </button>
        </div>
      </div>

      {score && page && (
        <div className="capability-result" data-shipsite-sample={sampleResult ? "" : undefined} data-tool-output data-state="success" data-testid="tool-result">
          {phase === "error" && <p>{"Previous successful conversion"}: {outputName}</p>}
          <div className="result-meta">
            <p className="result-line">
              {ui.pageWord} {selPage + 1}{page.pageCount ? ` ${ui.ofWord} ${page.pageCount}` : ""}, {ui.measureWord} {selMeasure + 1} · {mLabel}
              {warnings.length > 0 && <span className="warn-inline"> · {warnings[0]}</span>}
            </p>
            {sampleResult && <small data-shipsite-example-credit="sample-score.png"><a href="/sample-score.png">{ui.sampleCredit}</a></small>}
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

          {measureNotes.length > 0 && (
            <MidiPlayer pages={auditionPages} tempo={tempo} beats={beats} label={`Play measure ${selMeasure + 1}`} showButtonLabel />
          )}

          <div className="graph" data-measure={selMeasure + 1} role="group" aria-label={`Measure ${selMeasure + 1} pitches`}>
            {measureNotes.map((nt, i) => (
              <b key={i} style={{ transform: `translateY(${Math.max(0, 84 - (nt.n - 55) * 5)}px)` }}>
                {pitchName(nt.n)}
              </b>
            ))}
          </div>

          <div className="measure-nav">
            <button type="button" className="ghost-btn" onClick={addNote}>{ui.addNote}</button>
          </div>
          <div className="note-editor">
            {measureNotes.map((nt, i) => {
              const raw = (nt as EditableNote).raw;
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
            <button type="button" className="primary-btn download-btn" data-testid="tool-download" onClick={()=>download()}>
              {ui.downloadBtn}
            </button>
            <button type="button" data-musicxml data-testid="tool-xml" className="ghost-btn" onClick={()=>download(true)}>{ui.xmlBtn}</button>
            {exportError && <p role="alert">{"Export failed. Your score and edits are still here. Try downloading again."}</p>}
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
                    if (!sampleResult) track("import_confirm", { app: "other" });
                  }}
                >
                  {ui.importYes}
                </button>
              </p>
            )}
          </div>
        </div>
      )}

      {phase === "success" && score &&  <ResultOffer />}

      <p className="tool-fineprint">{ui.fineprint}</p>
    </section>
  );
}

