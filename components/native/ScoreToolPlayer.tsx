"use client";

import { track } from "@/lib/site-events";
import { useCallback, useEffect, useRef, useState } from "react";
import { playerText } from "@/lib/ui-strings";
import type { PageScore } from "@/lib/score-engine";

type Stop = () => void;

export function MidiPlayer({ pages, tempo, beats, label, showButtonLabel = false }: { pages: PageScore[]; tempo: number; beats: number; label: string; showButtonLabel?: boolean }) {
  const [playing, setPlaying] = useState(false);
  const [pos, setPos] = useState(0);
  const ctxRef = useRef<AudioContext | null>(null);
  const stopRef = useRef<Stop | null>(null);
  const posRef = useRef(0);

  const notes = pages.flatMap(p => p.parts.flatMap(part => part.map(n => ({...n, start: ((n.m ?? 0)*beats+n.t)*60/tempo, duration:n.d*60/tempo}))));
  const total = notes.reduce((end,n)=>Math.max(end,n.start+n.duration),0.1);
  const stop = useCallback(() => {
    stopRef.current?.(); stopRef.current=null;
    setPlaying(false);
  }, []);
  useEffect(()=>{stop(); posRef.current=0; setPos(0); return ()=>stopRef.current?.();},[pages,tempo,beats,stop]);
  function play(offset:number){
    stop();
    const ctx = ctxRef.current = new AudioContext();
    const origin=ctx.currentTime-offset;
    for(const n of notes){
      const end=origin+n.start+n.duration*.92;
      if(end<=ctx.currentTime)continue;
      const t=Math.max(ctx.currentTime,origin+n.start);
      const osc=ctx.createOscillator(), gain=ctx.createGain();
      osc.type='triangle'; osc.frequency.value=440*2**((n.n-69)/12);
      gain.gain.setValueAtTime(.095,t); gain.gain.exponentialRampToValueAtTime(.0001,end);
      osc.connect(gain).connect(ctx.destination); osc.start(t);osc.stop(end);
    }
    setPlaying(true);
    const timer=window.setInterval(()=>{
      const elapsed=ctx.currentTime-origin;
      posRef.current=elapsed>=total?0:elapsed;setPos(posRef.current);
      if(elapsed>=total)stop();
    },40);
    stopRef.current=()=>{clearInterval(timer);void ctx.close().catch(()=>{});};
  }
  const pct=pos/total*100;
  return (
    <div className="player">
      <button
        type="button"
        className={showButtonLabel ? "ghost-btn" : "play-btn"}
        data-testid="tool-play"
        aria-label={playing ? playerText.pause : label}
        aria-pressed={playing}
        onClick={() => {if(playing)stop();else {track("preview_play",{});play(posRef.current);}}}
      >
        <span aria-hidden="true">{playing ? "❚❚" : "▶"}</span>
        {showButtonLabel && <span>{playing?playerText.pause:label}</span>}
      </button>
      {!showButtonLabel && <span className="play-label">{playing?playerText.pause:label}</span>}
      <div className="beat-strip">
        {notes.map((n,i)=><i key={i} style={{left:`${100*n.start/total}%`,width:`${100*n.duration/total}%`,bottom:`${10+((n.n%12)*5)}%`}} />)}
        <b style={{left:`${pct}%`}} />
        <input type="range" min={0} max={100} step={0.1} value={pct} aria-label={playerText.seek} onChange={e=>{posRef.current=Number(e.target.value)*total/100;setPos(posRef.current);if(playing)play(posRef.current);}} />
      </div>
      <span className="play-time">{pos.toFixed(1)}s</span>
    </div>
  );
}
