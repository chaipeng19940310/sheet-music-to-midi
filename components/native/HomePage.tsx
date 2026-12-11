import { siteConfig } from "@/lib/site-config";
import { Section, Cards, Closing } from "@/components/Layout";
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
  workedExample?: { title: string; body: string };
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
    <Cards>
      {items.map((it) => (
        <div key={it.title} className="card">
          <h3>{it.title}</h3>
          <p>{rich(it.body)}</p>
        </div>
      ))}
    </Cards>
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
    <Section id={s.id} title={s.title} band>
      <div className={figure ? "section-split" : undefined}>
        <div className="section-copy">
          <p>{rich(s.body)}</p>
          {s.items && <SectionCards items={s.items} />}
          {s.steps && s.id !== "examples" && <SectionCards items={s.steps} />}
          {s.faq && (
            <div className="doc-faq">
              {s.faq.map((qa) => (
                <details key={qa.question}>
                  <summary>{qa.question}</summary>
                  <p>{rich(qa.answer)}</p>
                </details>
              ))}
            </div>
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
  const returnSection = byId("return");

  return (
    <>
      <SiteHeader config={siteConfig} />
      <main id="main">
        <Section id="converter" title={c.h1} level={1}>
          <div className="tool-row">
            <ScoreTool />
          </div>
          <p>{c.heroText}</p>
          <LimitNotice />
          <PaidUse />
        </Section>
        {sections
          .filter((s) => s.id !== "return")
          .map((s) => (
            <SectionBlock key={s.id} s={s}>
              {s.id === "examples" && (
                <>
                  <SampleRun />
                  {s.workedExample && s.steps && (
                    <>
                      <h3>{s.workedExample.title}</h3>
                      <p>{rich(s.workedExample.body)}</p>
                      <SectionCards items={s.steps} />
                    </>
                  )}
                </>
              )}
            </SectionBlock>
          ))}
        {returnSection && (
          <Closing
            id="return"
            title={returnSection.title}
            line={rich(returnSection.body)}
            action={
              <div className="home-offer">
                <PlanBuy
                  label="Start Teacher free for 7 days, then $7.99/month"
                  href="/api/pay/checkout?plan=teacher&trial=1"
                  product="teacher"
                  primary
                  moment="home"
                  where="home"
                />
                <p className="home-offer__compare">
                  Studio $14.99/month · save $30.88 a year · <a href="/pricing/">compare all plans</a>
                </p>
                <p className="home-offer__free">
                  <a className="ghost-btn" href="#converter">
                    {c.ctas?.[0]?.label ?? "Convert a page free"}
                  </a>
                </p>
              </div>
            }
          />
        )}
      </main>
      <SiteFooter config={siteConfig} />
    </>
  );
}
