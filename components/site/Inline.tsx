import type { ReactNode } from "react";

/** Renders an approved-copy body that may carry [label](href) markdown links. */
export function rich(body: string): ReactNode[] {
  const parts = body.split(/(\[[^\]]+\]\([^)]+\))/g);
  return parts.map((part, i) => {
    const m = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(part);
    if (!m) return <span key={i}>{part}</span>;
    return (
      <a key={i} href={m[2] || "#"}>
        {m[1]}
      </a>
    );
  });
}

export function Inline({ text }: { text: string }) {
  return <>{rich(text)}</>;
}
