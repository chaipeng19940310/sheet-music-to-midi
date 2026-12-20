"use client";

import { track } from "@/lib/site-events";
import { useCallback, useEffect, useRef, useState } from "react";
import { scoreToMidi } from "@/lib/score-engine";
import type { PageScore } from "@/lib/score-engine";

type Stop = () => void;

export function MidiPlayer({ pages, tempo, beats, label, showButtonLabel = false }: { pages: PageScore[]; tempo: number; beats: number; label: string; showButtonLabel?: boolean }) {
  const [playing, setPlaying] = useState(false);
  const [pos, setPos] = useState(0);
  const ctxRef = useRef<AudioContext | null>(null);
  const stopRef = useRef<Stop | null>(null);
  const posRef = useRef(0);

  useEffect(() => () => { stopRef.current?.(); ctxRef.current?.close().catch(() => {}); }, []);

  const stop = useCallback(() => {
    stopRef.current?.();
    stopRef.current = null;
    setPlaying(false);
    posRef.current = 0;
    setPos(0);
  }, []);

  const play = useCallback(async () => {
    if (playing) { stop(); return; }
    stopRef.current?.();
    const bytes = scoreToMidi(pages, tempo, "audition", beats);
    const evs: [number, number, number][] = [];
    let i = 14;
    const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const ntrk = dv.getUint16(10);
    let off = 14;
    for (let t = 0; t < ntrk; t++) {
      const len = dv.getUint32(off + 4); off += 8;
      const end = off + len;
      let tick = 0;
      let p = off;
      while (p < end - 1) {
        let delta = 0, b: number;
        do { b = dv.getUint8(p++); delta = (delta << 7) | (b & 0x7f); } while (b & 0x80);
        const st = dv.getUint8(p++);
        if (st === 0xff) { const l = dv.getUint8(p + 1); p += 2 + l; continue; }
        if (st === 0x90 && dv.getUint8(p + 1) > 0) {
          evs.push([tick, dv.getUint8(p + 1), dv.getUint8(p + 2)]);
          p += 2;
        } else if (st === 0x80 || st === 0x90) { p += 2; }
        else if ((st & 0xf0) === 0xc0 || (st & 0xf0) === 0xd0) { p += 1; }
        else { p += 2; }
        tick += delta;
      }
      off = end;
    }
    const spb = 60 / tempo;
    const total = evs.reduce((m, e) => Math.max(m, e[0] / 480 + 0.5), 1) * spb * 1000;
    const ctx = new AudioContext();
    ctxRef.current = ctx;
    const t0 = ctx.currentTime + 0.05;
    for (const [tick, note, vel] of evs) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.value = 440 * Math.pow(2, (note - 69) / 12);
      const start = t0 + (tick / 480) * spb;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime((vel / 127) * 0.22, start + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.42);
      osc.connect(gain).connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.45);
    }
    setPlaying(true);
    track("preview_play", {});
    posRef.current = 0;
    setPos(0);
    const timer = window.setInterval(() => {
      const el = (ctx.currentTime - t0) * 1000;
      posRef.current = Math.max(0, el);
      setPos(Math.max(0, el));
      if (el > total) { window.clearInterval(timer); stop(); }
    }, 120);
    stopRef.current = () => {
      window.clearInterval(timer);
      void ctx.close();
      setPlaying(false);
    };
  }, [pages, tempo, beats, playing, stop]);

  const totalMs = 4000;
  const pct = Math.min(100, Math.round((pos / totalMs) * 100));

  return (
    <div className="player">
      <button
        type="button"
        className={showButtonLabel ? "ghost-btn" : "play-btn"}
        data-testid="tool-play"
        aria-label={playing ? `${label} — pause` : label}
        aria-pressed={playing}
        onClick={() => void play()}
      >
        <span aria-hidden="true">{playing ? "❚❚" : "▶"}</span>
        {showButtonLabel && <span>{label}</span>}
      </button>
      {!showButtonLabel && <span className="play-label">{label}</span>}
      <div className="seek" role="slider" aria-label="Playback position" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}>
        <div className="seek-fill" style={{ width: `${pct}%` }} />
      </div>
      <span className="play-time">{(pos / 1000).toFixed(1)}s</span>
    </div>
  );
}
