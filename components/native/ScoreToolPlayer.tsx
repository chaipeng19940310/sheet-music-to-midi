"use client";

import { track } from "@/lib/site-events";
import { useCallback, useEffect, useRef, useState } from "react";

import type { PageScore } from "@/lib/score-engine";

type Stop = () => void;

export function MidiPlayer({ pages, tempo, beats, label, showButtonLabel = false }: { pages: PageScore[]; tempo: number; beats: number; label: string; showButtonLabel?: boolean }) {
  const [playing, setPlaying] = useState(false);
  const [pos, setPos] = useState(0);
  const [totalMs,setTotal]=useState(1);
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

  const play = useCallback(async (seek?:number) => {
    if (playing && seek===undefined) { stopRef.current?.(); return; }
    const offset=seek??posRef.current;
    stopRef.current?.();
    const spb = 60 / tempo;
    const evs = pages.flatMap(pg => pg.parts.flatMap(part => part.map(n => ({
      at: (((n as typeof n & {m?:number}).m ?? 0)*beats+n.t)*spb,
      note:n.n, duration:n.d*spb
    }))));
    const total = evs.reduce((end,e)=>Math.max(end,e.at+e.duration),0)*1000;
    if(typeof AudioContext === "undefined") {
      // WebKit without Web Audio can still play locally synthesized PCM.
      const rate=16000, length=Math.ceil(total*rate/1000);
      const bytes=new ArrayBuffer(44+2*length), view=new DataView(bytes);
      for(const [i,c] of [..."RIFF    WAVEfmt                     data"].entries()) view.setUint8(i,c.charCodeAt(0));
      for(const [i,v] of [[4,36+2*length],[16,16],[24,rate],[28,2*rate],[40,length*2]]) view.setUint32(i,v,true);
      for(const [i,v] of [[20,1],[22,1],[32,2],[34,16]]) view.setUint16(i,v,true);
      const samples=new Int16Array(bytes,44);
      for(const {at,note,duration} of evs){
        const freq=440*2**((note-69)/12), begin=Math.round(at*rate);
        for(let i=0;i<duration*rate*.94 && begin+i<length;i++){
          const t=i/rate, env=Math.min(1,t*90,(duration*.94-t)*30);
          samples[begin+i]=Math.max(-32000,Math.min(32000,samples[begin+i]+6000*Math.sin(2*Math.PI*freq*t)*env));
        }
      }
      const url=URL.createObjectURL(new Blob([bytes],{type:"audio/wav"}));
      const audio=new Audio(url);
      setTotal(total);setPlaying(true);
      audio.onloadedmetadata=()=>{audio.currentTime=offset/1000};
      audio.onended=stop;
      const timer=window.setInterval(()=>{posRef.current=audio.currentTime*1000;setPos(posRef.current)},100);
      const cleanup=()=>{window.clearInterval(timer);audio.pause();URL.revokeObjectURL(url);setPlaying(false)};
      stopRef.current=cleanup;
      try{await audio.play();track("preview_play",{})}catch{if(stopRef.current===cleanup)stop()}
      return;
    }
    const ctx = new AudioContext();
    ctxRef.current = ctx;
    setTotal(total);
    void ctx.resume().catch(stop);
    const t0 = ctx.currentTime + 0.05-offset/1000;
    for (const {at, note, duration} of evs) {
      if((at+duration)*1000<=offset)continue;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.value = 440 * Math.pow(2, (note - 69) / 12);
      const start = Math.max(ctx.currentTime,t0+at);
      const end = Math.max(start+0.02,t0+at+duration*0.92);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(0.14, start + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, end);
      osc.connect(gain).connect(ctx.destination);
      osc.start(start);
      osc.stop(end);
    }
    setPlaying(true);
    track("preview_play", {});
    posRef.current = offset;
    setPos(offset);
    const timer = window.setInterval(() => {
      const el = (ctx.currentTime - t0) * 1000;
      posRef.current = Math.max(0, el);
      setPos(Math.max(0, el));
      if (el > total) { window.clearInterval(timer); stop(); }
    }, 120);
    stopRef.current = () => {
      window.clearInterval(timer);
      if(ctx.state!=="closed") void ctx.close().catch(()=>{});
      setPlaying(false);
    };
  }, [pages, tempo, beats, playing, stop]);

  
  const pct = Math.min(100, Math.round((pos / totalMs) * 100));

  return (
    <div className="player">
      <button
        type="button"
        className={showButtonLabel ? "ghost-btn" : "play-btn"}
        data-testid="tool-play"
        aria-label={playing ? "Pause" : label}
        aria-pressed={playing}
        onClick={() => void play()}
      >
        <span aria-hidden="true">{playing ? "❚❚" : "▶"}</span>
        {showButtonLabel && <span>{playing?"Pause":label}</span>}
      </button>
      {!showButtonLabel && <span className="play-label">{playing?"Pause":label}</span>}
      <input type="range" aria-label="Playback position" min={0} max={100} value={pct} onChange={e=>{
        const next=totalMs*Number(e.target.value)/100;
        posRef.current=next; setPos(next); if(playing) void play(next);
      }} />
      <span className="play-time">{(pos / 1000).toFixed(1)}s</span>
    </div>
  );
}
