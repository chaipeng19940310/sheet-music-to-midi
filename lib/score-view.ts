import type { PageScore, NoteEvent } from "@/lib/score-engine";

/**
 * Views drawn from the events the engine recognized, shared by the tool and
 * the home page's real-sample section: one drawing of the source crop and one
 * grouping of a part's notes by measure, so both show exactly the same result.
 */

export type CropModel = {
  w: number;
  h: number;
  lines: { x0: number; x1: number; y: number }[];
  heads: { cx: number; cy: number; hit: boolean }[];
};

/**
 * The source crop drawn from the same staves/heads the editable events were
 * recognized from (the same set the audition and export revise).
 */
export function cropModel(page: PageScore | null, selPart: number, selMeasure: number): CropModel | null {
  if (!page || !page.staves.length) return null;
  const heads = page.heads.filter((h) => h.part === selPart || selPart >= page.parts.length);
  if (!heads.length) return null;
  const x0 = Math.min(...page.staves.map((s) => s.x0));
  const x1 = Math.max(...page.staves.map((s) => s.x1));
  const yTop = Math.max(...page.staves.flatMap(s => [s.yTop,s.yBottom]));
  const yBottom = Math.min(...page.staves.flatMap(s => [s.yTop,s.yBottom]));
  const pad = 24;
  const w = x1 - x0 + pad * 2;
  const h = yTop - yBottom + pad * 2;
  const flip = (y: number) => pad + (page.staves[0].yTop < page.staves[0].yBottom ? y-yBottom : yTop-y);
  const lines: CropModel["lines"] = [];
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
}

/** Notes of one part grouped by their measure number. */
export function groupMeasures(partData: NoteEvent[]): NoteEvent[][] {
  const ms: NoteEvent[][] = [];
  for (const nt of partData) {
    const mi = (nt as NoteEvent & { m?: number }).m ?? 0;
    (ms[mi] ||= []).push(nt);
  }
  return ms.length ? ms : [[]];
}
