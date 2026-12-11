import { siteConfig } from "@/lib/site-config";
import { Section, Cards, Closing } from "@/components/Layout";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import ScoreTool from "./ScoreTool";
import PaidUse from "@/components/site/PaidUse";
import PlanBuy from "@/components/site/PlanBuy";
import { content } from "@/lib/content";
import { rich } from "@/components/site/Inline";
import type { ReactNode } from "react";

type HomeSection = {
  id: string;
  title: string;
  body: string;
  items?: { title: string; body: string }[];
  steps?: { title: string; body: string }[];
};

type Figure = { src: string; alt: string; caption: string };

/** A diagram drawn for the section it sits in: it shows what the text beside it says. */
const FIGURES: Record<string, Figure> = {
  examples: {
    src: "/images/score-in-hand.png",
    alt: "A printed page of staff music with one measure marked and the notes in it read across to the right",
    caption: "One marked measure: the notes the tool reads out of a printed page.",
  },
  prepare: {
    src: "/images/flat-score.jpg",
    alt: "A single score page squared to the crop frame, its staff lines running level",
    caption: "A flat, single page squared to the frame — the easiest input the tool can read.",
  },
  limits: {
    src: "/images/bound-score.jpg",
    alt: "Staff lines curving away towards the binding of a book, with the outer edge of the page flat",
    caption: "A page photographed inside a book: the lines curve into the binding and the far side drifts.",
  },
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
          <p>{it.body}</p>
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
          {s.steps && <SectionCards items={s.steps} />}
          {children}
        </div>
        {figure && <SectionFigure figure={figure} />}
      </div>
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
        <Section id="converter" title={c.h1} lead={c.heroText} level={1}>
          <ScoreTool />
          <PaidUse />
        </Section>
        {sections
          .filter((s) => s.id !== "return")
          .map((s) => (
            <SectionBlock key={s.id} s={s} />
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
