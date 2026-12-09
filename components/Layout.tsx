import type { ReactNode } from "react";

import { rich } from "@/components/site/Inline";

export function Container({ children, className = "", style }: { children: ReactNode; className?: string; style?: React.CSSProperties }) {
  return (
    <div className={`container ${className}`} style={style}>
      {children}
    </div>
  );
}

export function Section({ children, className = "", id, tone }: { children: ReactNode; className?: string; id?: string; tone?: "surface" | "plain" }) {
  return (
    <section id={id} className={`section ${tone === "surface" ? "section-surface" : ""} ${className}`}>
      {children}
    </section>
  );
}

export function Points({ items, className = "" }: { items: { title: string; body: string }[]; className?: string }) {
  return (
    <ul className={`points ${className}`}>
      {items.map((p) => (
        <li key={p.title}>
          <strong>{p.title}</strong>
          <span>{rich(p.body)}</span>
        </li>
      ))}
    </ul>
  );
}

export function Cards({ cards, className = "" }: { cards: { title: string; body: string }[]; className?: string }) {
  return (
    <div className={`cards ${className}`}>
      {cards.map((c) => (
        <div className="card" key={c.title}>
          <h3>{c.title}</h3>
          <p>{rich(c.body)}</p>
        </div>
      ))}
    </div>
  );
}

export function Closing({ title, body, cta, href }: { title: string; body: string; cta: string; href: string }) {
  return (
    <div className="closing">
      <h2>{title}</h2>
      <p>{rich(body)}</p>
      <a className="btn btn-primary" href={href || "#"}>{cta}</a>
    </div>
  );
}
