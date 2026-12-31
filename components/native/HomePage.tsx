import { siteConfig } from "@/lib/site-config";
import { Faq, Section, Closing } from "@/components/Layout";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import ScoreTool from "./ScoreTool";
import PaidUse from "@/components/site/PaidUse";
import SampleRun from "@/components/site/SampleRun";
import CheckoutNotice from "@/components/site/CheckoutNotice";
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

function SectionBlock({ s, children }: { s: HomeSection; children?: ReactNode }) {
  const figure = FIGURES[s.id];
  return (
    <Section id={s.id === "converter" ? "instructions" : s.id} title={s.title}>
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
  const byId = (id: string) => sections.find((s) => s.id === id);
  const action = <a className="btn btn-primary" href="#converter">{c.ctas?.[0]?.label}</a>;
  const questions = c.faq?.map(f => ({question:f.question, answer:rich(f.answer)})) ?? [];
  const returnSection = byId("return");

  return (
    <>
      <SiteHeader config={siteConfig} />
      <main id="main">
        <Section id="converter" title={c.h1} level={1}>
          <ScoreTool />
          <div data-shipsite-sample=""><SampleRun /></div>
          <p className="section-copy">{rich(c.heroText ?? "")}</p>
          <CheckoutNotice />
          <PaidUse />
        </Section>
        {sections.filter(s => s.id !== "return").map(s => <SectionBlock key={s.id} s={s} />)}

        <Section id="faq" title="FAQ"><Faq items={questions} /></Section>
        {returnSection && <Closing id="return" title={returnSection.title} action={action} />}
        <p className="stage-line">Last updated: <time dateTime="2026-12-31">December 31, 2026</time></p>
      </main>
      <SiteFooter config={siteConfig} />
    </>
  );
}
