import { planCta } from "@/lib/plans";
import { siteConfig } from "@/lib/site-config";
import { Faq, Section, Closing } from "@/components/Layout";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import ScoreTool from "./ScoreTool";
import PaidUse from "@/components/site/PaidUse";
import PlanBuy from "@/components/site/PlanBuy";
import SampleRun from "@/components/site/SampleRun";
import LimitNotice from "@/components/site/LimitNotice";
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
  const byId = (id: string) => sections.find((s) => s.id === id);
  const checks = ["prepare", "photo-check", "photo-comparison", "photo-crop", "verification", "limits", "export"];
  const returnSection = byId("return");

  return (
    <>
      <SiteHeader config={siteConfig} />
      <main id="main">
        <Section id="converter" title={c.h1} lead={c.heroText} level={1}>
          <ScoreTool />
          <LimitNotice />
          <PaidUse />
        </Section>
        {sections
          .filter((s) => s.id !== "return")
          .map((s) => checks.includes(s.id) ? (s.id === checks[0] && (
            <Section key={s.id}>
              <div className="section-split">
              <div>
                {sections.filter((item) => checks.includes(item.id)).map((item) => (
                  <details key={item.id} id={item.id} className="ss-faq-item">
                    <summary>{item.title}</summary>
                    <div className="ss-faq-answer">
                      <p>{rich(item.body)}</p>
                      {item.items && <SectionCards items={item.items} />}
                      {item.steps && <SectionCards items={item.steps} />}
                    </div>
                  </details>
                ))}
              </div>
              <figure className="section-figure">
                <img src="/images/flat-score.jpg" alt="A flat score ready for a straight-on photo" loading="lazy" />
              </figure>
              </div>
            </Section>
          )) : (
            <SectionBlock key={s.id} s={s}>
              {s.id === "examples" ? <SampleRun /> : undefined}
            </SectionBlock>
          ))}
        {returnSection && (
          <Closing
            id="return"
            title={returnSection.title}
            line={rich(returnSection.body)}
            action={
              <div className="home-offer">
                <CheckoutNotice />
                <PlanBuy
                  label={planCta("teacher").label}
                  href={planCta("teacher").href}
                  product="teacher"
                  primary
                  moment="home"
                  where="home"
                />
                <p className="home-offer__compare">
                  {studioMonthly} · save ${studioSavings} a year · <a href="/pricing/">compare all plans</a>
                </p>
                <p className="home-offer__free">
                  <a className="ghost-btn plan-buy-full" href="#converter">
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
