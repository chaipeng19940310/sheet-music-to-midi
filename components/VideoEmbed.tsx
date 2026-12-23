// Pinned YouTube mount. Authored JSX cannot emit <iframe> (js-admission
// inline_embed); this module is the only sanctioned way to put a video on
// a generated page. Only youtube-nocookie.com embed URLs render.

import { youtubeEmbedSrc } from "@/lib/content";

export function VideoEmbed({ src, title }: { src: string; title?: string }) {
  const embed = youtubeEmbedSrc(src);
  return embed ? <a href={embed}>{title ?? src}</a> : null; }
