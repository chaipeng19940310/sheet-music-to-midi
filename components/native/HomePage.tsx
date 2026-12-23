import { planCta } from "@/lib/plans";
import { siteConfig } from "@/lib/site-config";
import { Faq, Section, Closing } from "@/components/Layout";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import ScoreTool from "./ScoreTool";
import PaidUse from "@/components/site/PaidUse";
import PlanBuy from "@/components/site/PlanBuy";
import SampleRun from "@/components/site/SampleRun";
import LimitNotice from "@/components/site/LimitNotice";
import { content } from "@/lib/content";
import { rich } from "@/components/site/Inline";
import type { ReactNode } from "react";

type HomeSection = {
  id: string;
  title: string;
  body: string;
  items?: { title: string; body: string }[];
  steps?: { title: string; body: string }[];
  faq?: { question: string; answer: string }[];
};

type Figure = { src: string; alt: string; caption: string };

/** A diagram drawn for the section it sits in: it shows what the text beside it says. */
const FIGURES: Record<string, Figure> = {
  project: {
    src: "/images/practice-part.jpg",
    alt: "Two staves of one score each sending an arrow to its own separate output file",
    caption: "Two parts of one score, each leaving the tool as its own practice MIDI.",
  },
};

function SectionCards({ items }: { items: { title: string; body: string }[] }) {
  return (
    <div className="ss-stack">
      {items.map((it) => (
        <div key={it.title} className="card ss-flow">
          <h3>{it.title}</h3>
          <p>{rich(it.body)}</p>
        </div>
      ))}
    </div>
  );
}

function SectionFigure({ figure }: { figure: Figure }) {
  return (
    <figure className="section-figure">
      <img src={figure.src} alt={figure.alt} width={1200} height={750} loading="lazy" decoding="async" />
      <figcaption>{figure.caption}</figcaption>
    </figure>
  );
}

const studioMonthly = planCta("studio").label;
const amount = (label: string) => Number(label.match(/\$([\d.]+)/)?.[1]);
const studioSavings = (12 * amount(studioMonthly) - amount(planCta("studio-year").label)).toFixed(2);

function SectionBlock({ s, children }: { s: HomeSection; children?: ReactNode }) {
  const figure = FIGURES[s.id];
  return (
    <Section id={s.id} title={s.title}>
      <div className={figure ? "section-split" : undefined}>
        <div className="section-copy ss-flow">
          <div className="doc-faq"><p>{rich(s.body)}</p></div>
          {s.items && <SectionCards items={s.items} />}
          {s.steps && <SectionCards items={s.steps} />}
          {s.faq && (
            <Faq items={s.faq.map((f) => ({ question: f.question, answer: rich(f.answer) }))} />
          )}
        </div>
        {figure && <SectionFigure figure={figure} />}
      </div>
      {children}
    </Section>
  );
}

export default function HomePage() {
  const c = content();
  const sections = c.sections as HomeSection[];
  const action = <a className="primary-btn" href="#converter">{c.ctas?.[0]?.label}</a>;
  const body = sections.map(s => {
    if (s.id === "return") return <Closing key={s.id} id={s.id} title={s.title} line={rich(s.body)} action={action} />;
    return <SectionBlock key={s.id} s={s.id === "converter" ? {...s,id:"prepare"} : s} />;
  });
  return <>
    <SiteHeader config={siteConfig} />
    <main id="main">
      <Section id="converter" title={c.h1} level={1}>
        <ScoreTool />
        <p className="score-intro">{c.heroText}</p>
        <PaidUse />
      </Section>
      {body}
    </main>
    <SiteFooter config={siteConfig} />
  </>;
}
