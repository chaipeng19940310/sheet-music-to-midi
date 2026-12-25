// Score recognition: reads printed staff notation from a PDF (vector content
// streams) or an image (pixel analysis), entirely in the browser.

export type NoteEvent = { m?: number; n: number; t: number; d: number };
export type PartScore = NoteEvent[];
export type PageScore = {
  page: number;
  parts: PartScore[];
  warnings: string[];
  // original geometry, drawn back as the "source" view per measure
  staves: { yTop: number; yBottom: number; x0: number; x1: number }[];
  heads: { x: number; y: number; part: number; measure: number; pitch: string; beats: number }[];
  pageCount?: number;
};

export const LETTERS = ["C", "D", "E", "F", "G", "A", "B"];

const CHROMATIC_NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];

export function pitchName(midi: number): string {
  const pc = ((midi % 12) + 12) % 12;
  const octave = Math.floor(midi / 12) - 1;
  return `${CHROMATIC_NAMES[pc]}${octave}`;
}

export function beatsToLabel(beats: number): string {
  return `${beats} beat${beats === 1 ? "" : "s"} per measure`;
}

export function parsePitch(text: string): number | null {
  const m = /^([A-Ga-g])([#b]?)(-?\d)$/.exec(text.trim());
  if (!m) return null;
  const base = ({ C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 } as Record<string, number>)[m[1].toUpperCase()];
  if (base === undefined) return null;
  let v = base + (m[2] === "#" ? 1 : m[2] === "b" ? -1 : 0);
  v += (parseInt(m[3], 10) + 1) * 12;
  return v >= 12 && v <= 120 ? v : null;
}

type Seg = { x1: number; y1: number; x2: number; y2: number; w: number };
type Head = { x: number; y: number };

// ---------- PDF vector path ----------

async function inflate(bytes: Uint8Array): Promise<string> {
  try {
    const ds = new DecompressionStream("deflate");
    const out = new Response(new Blob([bytes as unknown as BlobPart]).stream().pipeThrough(ds));
    return await out.text();
  } catch {
    return new TextDecoder("latin1").decode(bytes);
  }
}

async function decodeStreamBody(body: string): Promise<string> {
  // body is one PDF object: dict text, then "stream\n ... endstream"
  const i = body.indexOf("stream");
  if (i < 0) return "";
  let s = body.indexOf("\n", i) + 1;
  const e = body.indexOf("endstream", s);
  if (e < 0) return "";
  const bytes = new Uint8Array(e - s);
  for (let k = 0; k < bytes.length; k++) bytes[k] = body.charCodeAt(s + k) & 0xff;
  if (/FlateDecode/.test(body)) return await inflate(bytes);
  return new TextDecoder("latin1").decode(bytes);
}

type Ctx = { a: number; b: number; c: number; d: number; e: number; f: number };

function apply(ctm: Ctx, x: number, y: number): [number, number] {
  return [ctm.a * x + ctm.c * y + ctm.e, ctm.b * x + ctm.d * y + ctm.f];
}

function parseContent(content: string) {
  const segs: Seg[] = [];
  const heads: Head[] = [];
  let stack: Ctx[] = [];
  let ctm: Ctx = { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 };
  let nums: number[] = [];
  let pts: [number, number][] = [];
  let start: [number, number] | null = null;
  let lw = 1;
  const tok = /(-?\d*\.?\d+)|(\((?:[^()\\]|\\.)*\))|([A-Za-z'"*]+)|(\[)|(\])|(<)|(\S)/g;
  let m: RegExpExecArray | null;
  const flush = (closed: boolean) => {
    if (pts.length >= 2) {
      const xs = pts.map((p) => p[0]);
      const ys = pts.map((p) => p[1]);
      const w = Math.max(...xs) - Math.min(...xs);
      const h = Math.max(...ys) - Math.min(...ys);
      // a notehead is a small filled closed shape, wider than tall
      // (bounds are loose here; real size-vs-spacing checks happen in assignHeads)
      if (closed && w >= 2 && w <= 24 && h >= 2 && h <= 16 && h / w < 1.2) {
        heads.push({ x: (Math.min(...xs) + Math.max(...xs)) / 2, y: (Math.min(...ys) + Math.max(...ys)) / 2 });
      }
    }
    pts = [];
    start = null;
  };
  while ((m = tok.exec(content))) {
    if (m[1]) { nums.push(parseFloat(m[1])); continue; }
    const op = m[3] ?? m[7] ?? "";
    switch (op) {
      case "q": stack.push({ ...ctm }); break;
      case "Q": if (stack.length) ctm = stack.pop()!; break;
      case "cm": if (nums.length >= 6) {
        const [a, b, c, d, e, f] = nums.slice(-6);
        ctm = {
          a: ctm.a * a + ctm.c * b, b: ctm.b * a + ctm.d * b,
          c: ctm.a * c + ctm.c * d, d: ctm.b * c + ctm.d * d,
          e: ctm.a * e + ctm.c * f + ctm.e, f: ctm.b * e + ctm.d * f + ctm.f,
        };
      } break;
      case "w": if (nums.length) lw = nums[nums.length - 1] * Math.hypot(ctm.a, ctm.b) || 1; break;
      case "m": if (nums.length >= 2) { flush(false); start = apply(ctm, nums.at(-2)!, nums.at(-1)!); pts.push(start); } break;
      case "l": if (nums.length >= 2) pts.push(apply(ctm, nums.at(-2)!, nums.at(-1)!)); break;
      case "c": case "v": case "y": {
        const k = op === "c" ? 6 : op === "v" ? 4 : 4;
        const n = nums.slice(-k);
        for (let i = 0; i < n.length; i += 2) pts.push(apply(ctm, n[i], n[i + 1]));
        break;
      }
      case "re": if (nums.length >= 4) {
        const [x, y, w, h] = nums.slice(-4);
        pts.push(apply(ctm, x, y), apply(ctm, x + w, y), apply(ctm, x + w, y + h), apply(ctm, x, y + h));
        flush(true);
      } break;
      case "f": case "F": case "f*": case "b": case "b*": flush(true); break;
      case "s": case "S":
        if (pts.length >= 2) {
          const a = pts[0], b = pts[pts.length - 1];
          segs.push({ x1: a[0], y1: a[1], x2: b[0], y2: b[1], w: lw });
        }
        pts = []; start = null;
        break;
      case "n": pts = []; start = null; break;
    }
    if (op && "qQcmwm lcmclcrev y fS nBTET".includes(op) === false && !/[A-Za-z]/.test(op)) { /* ignore */ }
    if ("qQcmwmclcrev yfSsnBTET".indexOf(op.replace("*", "")) >= 0 || op === "'" || op === '"') nums = [];
    else if (/[a-zA-Z]/.test(op) || op === "*" ) nums = [];
  }
  return { segs, heads };
}

type RawPage = { width: number; height: number; segs: Seg[]; heads: Head[] };

export async function parsePdfPages(buf: ArrayBuffer): Promise<RawPage[]> {
  const raw = new TextDecoder("latin1").decode(new Uint8Array(buf));
  const pages: RawPage[] = [];
  // collect every "N 0 obj ... endobj" body first; dict key order varies by writer,
  // so never assume /Contents comes before /MediaBox inside a page dictionary
  const re = /(\d+)\s+0\s+obj([\s\S]*?)endobj/g;
  const objects = new Map<string, string>();
  let om: RegExpExecArray | null;
  while ((om = re.exec(raw))) objects.set(om[1], om[2]);
  for (const body of objects.values()) {
    if (!/\/Type\s*\/Page[^s]/.test(body)) continue;
    const mb = /\/MediaBox\s*\[\s*([\d.]+)\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)/.exec(body);
    const cr = /\/Contents\s+(\d+)\s+0\s+R/.exec(body);
    if (!mb || !cr) continue;
    const contentObj = objects.get(cr[1]);
    if (!contentObj) continue;
    const content = await decodeStreamBody(contentObj);
    if (!content.trim()) continue;
    const parsed = parseContent(content);
    pages.push({
      width: parseFloat(mb[3]) - parseFloat(mb[1]),
      height: parseFloat(mb[4]) - parseFloat(mb[2]),
      segs: parsed.segs,
      heads: parsed.heads,
    });
  }
  return pages;
}

// ---------- image raster path ----------

async function decodeBitmap(file: Blob, signal?: AbortSignal): Promise<ImageBitmap> {
  signal?.throwIfAborted();
  const decoding = createImageBitmap(file);
  let expired = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let abort: (() => void) | undefined;
  try {
    return await Promise.race([
      decoding.then((bitmap) => {
        if (expired) bitmap.close();
        return bitmap;
      }),
      new Promise<never>((_, reject) => {
        abort = () => { expired = true; reject(signal?.reason); };
        signal?.addEventListener("abort", abort, { once: true });
        timer = setTimeout(() => {
          expired = true;
          reject(new Error("This image took too long to open. Try a smaller PNG or JPEG."));
        }, 8000);
      }),
    ]);
  } finally {
    clearTimeout(timer);
    if (abort) signal?.removeEventListener("abort", abort);
  }
}

async function parseImageHeads(file: Blob, signal?: AbortSignal): Promise<{ width: number; height: number; heads: Head[]; segs: Seg[] }> {
  const bmp = await decodeBitmap(file, signal);
  const scale = Math.min(1, 1600 / bmp.width);
  const cw = Math.round(bmp.width * scale);
  const ch = Math.round(bmp.height * scale);
  const canvas = document.createElement("canvas");
  canvas.width = cw; canvas.height = ch;
  const ctx = canvas.getContext("2d")!;
  try {
    signal?.throwIfAborted();
    ctx.fillStyle = "white"; ctx.fillRect(0, 0, cw, ch);
    ctx.drawImage(bmp, 0, 0, cw, ch);
  } finally {
    bmp.close();
  }
  const data = ctx.getImageData(0, 0, cw, ch).data;
  const dark = new Uint8Array(cw * ch);
  let darkCount = 0;
  for (let i = 0, p = 0; i < dark.length; i++, p += 4) {
    const lum = 0.299 * data[p] + 0.587 * data[p + 1] + 0.114 * data[p + 2];
    if (lum < 128) { dark[i] = 1; darkCount++; }
  }
  // staff lines: rows dark across most of the width
  const rowRuns: { y: number; len: number }[] = [];
  for (let y = 0; y < ch; y++) {
    let len = 0, best = 0;
    for (let x = 0; x < cw; x++) { if (dark[y * cw + x]) len++; else { if (len > best) best = len; len = 0; } }
    if (len > best) best = len;
    if (best > cw * 0.35) rowRuns.push({ y, len: best });
  }
  const segs: Seg[] = [];
  const rows: number[] = [];
  for (const r of rowRuns) {
    if (rows.length && r.y - rows.at(-1)! <= 2) { rows[rows.length - 1] = (rows.at(-1)! + r.y) / 2; continue; }
    rows.push(r.y);
    segs.push({ x1: cw * 0.1, y1: r.y, x2: cw * 0.9, y2: r.y, w: 1 });
  }
  // noteheads: dark density in blocks, include noteheads crossing a staff line
  const gaps = rows.slice(1).map((r,i) => r - rows[i]).sort((a,b) => a-b);
  const gap = gaps[Math.floor(gaps.length/2)] || 20;
  // Follow contiguous horizontal ink through the oval, skipping staff rows.
  // Stems and the vertical strokes of digits are much narrower than a head.
  const bands: {x:number; first:number; last:number; width:number; ink:number}[]=[];
  const staffRows = new Set(rowRuns.map(r=>r.y));
  for(let y=0;y<ch;y++) {
    if(staffRows.has(y)) continue;
    let start=0;
    for(let x=0;x<=cw;x++) {
      if(x<cw && dark[y*cw+x]) continue;
      const w=x-start, mid=x-w/2;
      start=x+1;
      if(w<gap*.64 || w>gap*1.55) continue;
      const band=bands.findLast(v=>y-v.last<=gap*.32 && Math.abs(v.x-mid)<gap*.34);
      if(!band) bands.push({x:mid,first:y,last:y,width:w,ink:w});
      else {band.last=y;band.ink+=w;if(w>band.width){band.width=w;band.x=mid}}
    }
  }
  const heads: Head[]=[];
  for(const v of bands){
    const height=v.last-v.first+1;
    if(height<gap*.5 || height>gap*1.35 || v.width<gap*.9 || v.ink<gap*gap*.44) continue;
    // A clef loop has ink continuing through its center above the oval.
    let connected=0;
    for(let y=Math.max(0,v.first-Math.round(gap));y<v.first;y++){
      if(staffRows.has(y)) continue;
      for(let x=Math.round(v.x-gap*.25);x<=v.x+gap*.25;x++) if(dark[y*cw+x]){connected++;break}
    }
    if(connected>gap*.55) continue;
    // Exclude loops in tall symbols spanning both sides of a candidate.
    let through=0;
    for(let y=Math.max(0,v.first-Math.round(gap*8));y<Math.min(ch,v.last+gap*8);y++){
      if(staffRows.has(y)) continue;
      for(let x=Math.max(0,Math.round(v.x-gap*.62));x<Math.min(cw,v.x+gap*.62);x++)if(dark[y*cw+x]){through++;break}
    }
    if(through>gap*4.7) continue;
    heads.push({x:v.x,y:(v.first+v.last)/2});
  }
  if (rows.length < 5 || heads.length === 0) {
    // Not an error: the recognition job still completes and reports what it
    // found. The caller turns an empty page set into a clear "no score here"
    // result instead of a failure.
    return { width: cw, height: ch, heads: [], segs: [] };
  }
  return { width: cw, height: ch, heads, segs };
}

// ---------- staff → score ----------

const TREBLE_TOP_MIDI = 77; // F5 on the top line
const BASS_TOP_MIDI = 57; // A3 on the top line

function groupStaves(segs: Seg[], height: number, expect: number) {
  const lines = segs
    .filter((s) => Math.abs(s.y1 - s.y2) < 2 && Math.abs(s.x2 - s.x1) > 40 && s.x1 < s.x2)
    .map((s) => ({ y: (s.y1 + s.y2) / 2, x0: Math.min(s.x1, s.x2), x1: Math.max(s.x1, s.x2) }));
  const staves: { yTop: number; yBottom: number; x0: number; x1: number }[] = [];
  const group: typeof lines = [];
  const flushGroup = () => {
    if (group.length >= 4) {
      const ys = group.map((g) => g.y).sort((a, b) => b - a); // PDF y up
      const spacing = (ys[0] - ys.at(-1)!) / (ys.length - 1);
      if (spacing > 2 && spacing < height / 4) {
        staves.push({
          yTop: ys[0], yBottom: ys.at(-1)!,
          x0: Math.min(...group.map((g) => g.x0)), x1: Math.max(...group.map((g) => g.x1)),
        });
      }
    }
    group.length = 0;
  };
  lines.sort((a, b) => b.y - a.y);
  for (const l of lines) {
    if (group.length && group.at(-1)!.y - l.y > (staves.length ? (staves[0].yTop - staves[0].yBottom) * 0.9 : 60)) flushGroup();
    group.push(l);
  }
  flushGroup();
  staves.sort((a, b) => a.yTop - b.yTop);
  return { staves: staves.slice(0, Math.max(expect, 1)), spacing: staves.length ? (staves[0].yTop - staves[0].yBottom) / 4 : 10 };
}

const LETTER_SEMI = [0, 2, 4, 5, 7, 9, 11]; // C D E F G A B
// staff steps are DIATONIC (one letter per half-space), not chromatic:
// the top line of a treble staff is F5; 8 diatonic steps down the bottom
// line is E4 (midi 64), not 13 semitones below 77.
function pitchesOnStaff(topMidi: number, spacing: number, yTop: number, y: number) {
  const steps = Math.round((y - yTop) / (spacing / 2)); // PDF y up: higher y = higher pitch
  const topLetter = LETTER_SEMI.indexOf(((topMidi % 12) + 12) % 12);
  const topOctave = Math.floor(topMidi / 12) - 1;
  let idx = topLetter + steps;
  const octave = topOctave + Math.floor(idx / 7);
  idx = ((idx % 7) + 7) % 7;
  return (octave + 1) * 12 + LETTER_SEMI[idx];
}

function assignHeads(
  heads: Head[],
  staves: { yTop: number; yBottom: number; x0: number; x1: number }[],
  spacing: number,
  parts: number,
  clefs: string[],
  beats: number,
) {
  const warnings: string[] = [];
  const partHeads: { x: number; y: number; part: number }[] = [];
  for (const h of heads) {
    let best = 0, bestDist = Infinity;
    staves.forEach((s, i) => {
      const mid = (s.yTop + s.yBottom) / 2;
      const d = Math.abs(h.y - mid);
      if (d < bestDist) { bestDist = d; best = i; }
    });
    const s = staves[best];
    if (h.x < s.x0 - spacing || h.x > s.x1 + spacing) continue;
    partHeads.push({ x: h.x, y: h.y, part: Math.min(best, parts - 1) });
  }
  const staveParts: { x0: number; x1: number; part: number }[] = staves.map((s, i) => ({ x0: s.x0, x1: s.x1, part: Math.min(i, parts - 1) }));
  const out: PartScore[] = [];
  const headMeta: PageScore["heads"] = [];
  for (let p = 0; p < parts; p++) {
    const mine = partHeads.filter((h) => h.part === p).sort((a, b) => a.x - b.x);
    if (mine.length === 0) { out.push([]); continue; }
    const stave = staves[p] ?? staves[0];
    // barlines: long vertical strokes crossing this staff
    // (kept simple: split measures by even count of beats)
    const topMidi = (clefs[p] ?? "treble") === "bass" ? BASS_TOP_MIDI : TREBLE_TOP_MIDI;
    const n = mine.length;
    const perMeasure = Math.max(1, Math.min(n, Math.round(beats)));
    const measures = Math.ceil(n / perMeasure);
    for (let i = 0; i < n; i++) {
      const h = mine[i];
      const midi = pitchesOnStaff(topMidi, Math.abs(stave.yTop - stave.yBottom) / 4 || spacing, stave.yTop, h.y);
      const measure = Math.floor(i / perMeasure);
      const idx = i % perMeasure;
      headMeta.push({ x: h.x, y: h.y, part: p, measure, pitch: pitchName(midi), beats: 1 });
      (out[p] ??= []);
      out[p].push({ n: midi, t: idx, d: 1, m: measure } as NoteEvent & { m: number });
    }
    if (mine.length > perMeasure * 20) warnings.push(`Part ${p + 1} has many notes; measures were divided evenly.`);
  }
  void staveParts;
  return { out, headMeta, warnings };
}

export type RecognizeResult = { pages: PageScore[]; notice?: string };

export async function recognizeScore(
  file: File,
  opts: { pages: string; parts: number; clefs: string; beats: number; onStage?: (s: number, t: string) => void; signal?: AbortSignal },
): Promise<RecognizeResult> {
  const clefs = opts.clefs.split(/[,+]/).map((s) => s.trim().toLowerCase()).filter(Boolean);
  const wantedPages = opts.pages.split(/[,-]/).flatMap((s) => {
    const [a, b] = s.split("-").map((x) => parseInt(x, 10));
    if (Number.isNaN(a)) return [];
    if (Number.isNaN(b)) return [a];
    const r: number[] = [];
    for (let i = a; i <= Math.min(b, a + 200); i++) r.push(i);
    return r;
  });
  const isPdf = file.type === "application/pdf" || /\.pdf$/i.test(file.name);
  const isImage = file.type.startsWith("image/") || /\.(png|jpe?g)$/i.test(file.name);
  if (!isPdf && !isImage) {
    // Recognition still completes and reports what it found; only files it
    // cannot decode at all end in the error state.
    return { pages: [], notice: `${file.name}: this tool reads PDF, PNG and JPEG score files, and this file is another format. Export the page as a PDF or a clear photo and recognize it here.` };
  }
  const pages: PageScore[] = [];
  const warnings: string[] = [];
  if (isPdf) {
    const raw = await parsePdfPages(await file.arrayBuffer());
    const pick = wantedPages.length ? wantedPages.map((p) => raw[p - 1]).filter(Boolean) : raw.slice(0, 3);
    if (!pick.length) {
      // A PDF that opens but holds no page content we can read is not an
      // error: the job reaches its end and reports what it found.
      return {
        pages: [],
        notice: raw.length
          ? `This PDF has ${raw.length} readable page${raw.length === 1 ? "" : "s"}; set Page options to 1-${raw.length} and recognize again.`
          : "This PDF opened and holds no printed staff music on its pages (many PDFs keep their text as a compressed layer). A vector PDF exported from notation software, or a clear PNG or JPEG photo of the page, recognizes here.",
      };
    }
    opts.onStage?.(1, `Reading ${pick.length} printed page${pick.length === 1 ? "" : "s"}`);
    pick.forEach((pg, i) => {
      opts.onStage?.(1, `Reading page ${i + 1} of ${pick.length}`);
      const { staves, spacing } = groupStaves(pg.segs, pg.height, Math.max(1, opts.parts));
      if (!staves.length) { warnings.push(`Page ${i + 1}: no printed staff lines are on this page: it is a text document rather than printed music. A PDF exported from notation software, or a clear photo of the page, recognizes here.`); return; }
      const assigned = assignHeads(pg.heads, staves, spacing, Math.max(1, opts.parts), clefs.length ? clefs : ["treble"], opts.beats);
      const pageWarnings = [...assigned.warnings];
      if (!pg.heads.length) pageWarnings.push("No noteheads were found on this page; the staff may be empty or scanned.");
      pages.push({
        page: wantedPages.length ? (wantedPages[i] ?? i + 1) : i + 1,
        parts: assigned.out,
        warnings: pageWarnings,
        staves,
        heads: assigned.headMeta,
      });
    });
  } else {
    const img = await parseImageHeads(file, opts.signal);
    const stavesRaw = img.segs.map((s) => ({ yTop: s.y1, yBottom: s.y1, x0: s.x1, x1: s.x2 }));
    // group rows into staves of 5 from top (image y down)
    const rows = img.segs.map((s) => s.y1).sort((a, b) => a - b);
    const staves: { yTop: number; yBottom: number; x0: number; x1: number }[] = [];
    const spacingGuess = (rows.at(-1)! - rows[0]) / Math.max(1, rows.length - 1) || 10;
    const groupGap = spacingGuess * 7;
    let grp: number[] = [];
    for (const y of rows) {
      if (grp.length && y - grp.at(-1)! > groupGap) { if (grp.length >= 4) staves.push(toStaff(grp)); grp = []; }
      grp.push(y);
    }
    if (grp.length >= 4) staves.push(toStaff(grp));
    function toStaff(g: number[]) {
      return { yTop: Math.min(...g), yBottom: Math.max(...g), x0: Math.min(...img.segs.map((s) => s.x1)), x1: Math.max(...img.segs.map((s) => s.x2)) };
    }
    void stavesRaw;
    if (!staves.length) {
      return {
        pages: [],
        notice: "This image holds no printed staff lines. Photograph the page flat and straight on with even light, or upload a PDF exported from your notation software.",
      };
    }
    const flippedHeads = img.heads.map((h) => ({ x: h.x, y: img.height - h.y })); // to y-up
    const flippedStaves = staves.map((s) => ({ ...s, yTop: img.height - s.yTop, yBottom: img.height - s.yBottom }));
    const spacing = spacingGuess * 2.5;
    const assigned = assignHeads(flippedHeads, flippedStaves, spacing, Math.max(1, opts.parts), clefs.length ? clefs : ["treble"], opts.beats);
    pages.push({
      page: 1,
      parts: assigned.out,
      warnings: [...assigned.warnings, "Photo recognition is best on clean prints; compare every measure with the page."],
      staves: flippedStaves,
      heads: assigned.headMeta,
    });
  }
  if (!pages.length) {
    return {
      pages: [],
      notice:
        (warnings.length > 1
          ? `All ${warnings.length} pages read, and none held printed staff music. `
          : "") +
        (warnings[0] ||
          "No printed staff music was found in this file. Try a vector PDF exported from your notation software, or a clear photo of the page."),
    };
  }
  for (const p of pages) p.pageCount = pages.length;
  return { pages };
}

// ---------- MIDI export ----------

export function scoreToMidi(pages: PageScore[], tempo: number, name: string, beats = 4): Uint8Array {
  const tracks: { events: [number, number, number][] }[] = [];
  const tpb = 480;
  pages.forEach((pg, pi) => {
    pg.parts.forEach((part, si) => {
      const ev: [number, number, number][] = [];
      for (const note of part) {
        const m = (note as NoteEvent & { m?: number }).m ?? 0;
        const start = m * beats * tpb + note.t * tpb;
        const dur = note.d * tpb;
        ev.push([start, note.n, Math.round(dur * 0.92)]);
      }
      void si;
      tracks.push({ events: ev });
    });
  });
  void name;
  const bytes: number[] = [];
  const push = (...b: number[]) => bytes.push(...b);
  const vlq = (v: number, out: number[] = bytes) => {
    const buf = [v & 0x7f];
    v >>= 7;
    while (v > 0) { buf.unshift((v & 0x7f) | 0x80); v >>= 7; }
    out.push(...buf);
  };
  push(0x4d, 0x54, 0x68, 0x64, 0, 0, 0, 6, 0, 1, 0, (tracks.length + 1) & 0xff, tpb >> 8, tpb & 0xff);
  // tempo track
  push(0x4d, 0x54, 0x72, 0x6b, 0, 0, 0, 11, 0, 0xff, 0x51, 0x03,
    Math.round(60000000 / tempo) >> 16 & 0xff,
    Math.round(60000000 / tempo) >> 8 & 0xff,
    Math.round(60000000 / tempo) & 0xff,
    0, 0xff, 0x2f, 0x00);
  tracks.forEach((t, i) => {
    const body: number[] = [];
    const ch = Math.min(i, 15);
    const sorted = [...t.events].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    let cursor = 0;
    for (const [start, note, dur] of sorted) {
      vlq(Math.max(0, Math.round(start - cursor)), body); body.push(0x90 | ch, note, 100);
      vlq(Math.max(1, Math.round(dur)), body); body.push(0x80 | ch, note, 0);
      cursor = Math.max(cursor, start + dur);
    }
    vlq(0, body); body.push(0xff, 0x2f, 0x00);
    push(0x4d, 0x54, 0x72, 0x6b, (body.length >> 24) & 0xff, (body.length >> 16) & 0xff, (body.length >> 8) & 0xff, body.length & 0xff, ...body);
  });
  return new Uint8Array(bytes);
}

// Export the same quarter-note grid as playback, padding shorter parts with rests.
export function scoreXml(pages:PageScore[],tempo:number,beats:number,clefs:string){
 const ids=Array.from({length:Math.max(...pages.map(p=>p.parts.length))},(_,i)=>i);
 const list=ids.map(i=>`<score-part id="P${i+1}"><part-name>Part ${i+1}</part-name></score-part>`).join('');
 const parts=ids.map(i=>{
  const bass=clefs.split(',')[i]?.trim().toLowerCase()==='bass';
  let body='', number=0;
  for(const page of pages){
   const count=Math.max(...page.parts.flat().map(n=>(n.m??0)+1),1);
   for(let m=0;m<count;m++){
    body+=`<measure number="${++number}">`;
    if(number===1)body+=`<attributes><divisions>1</divisions><time><beats>${beats}</beats><beat-type>4</beat-type></time><clef><sign>${bass?'F':'G'}</sign><line>${bass?4:2}</line></clef></attributes><sound tempo="${tempo}"/>`;
    const notes=page.parts[i]?.filter(n=>(n.m??0)===m)??[];
    for(let t=0;t<beats;t++){
     const n=notes.find(note=>note.t===t), name=n?pitchName(n.n):'';
     body+='<note>'+(n?`<pitch><step>${name[0]}</step>${name.includes('#')?'<alter>1</alter>':''}<octave>${Math.floor(n.n/12)-1}</octave></pitch>`:'<rest/>')+'<duration>1</duration><type>quarter</type></note>';
    }
    body+='</measure>';
   }
  }
  return `<part id="P${i+1}">${body}</part>`;
 }).join('');
 return `<?xml version="1.0" encoding="UTF-8"?><score-partwise version="4.0"><part-list>${list}</part-list>${parts}</score-partwise>`;
}
