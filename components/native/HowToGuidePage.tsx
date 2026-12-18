import FaqSchema from "@/components/site/FaqSchema";
import { Faq, Section, Cards } from "@/components/Layout";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { siteConfig } from "@/lib/site-config";
import { content } from "@/lib/content";
import { rich } from "@/components/site/Inline";

type GuideItem = { title: string; body: string };

type GuideSection = {
  id: string;
  title: string;
  body: string;
  items?: GuideItem[];
};

type GuideCta = { label: string; href: string; primary?: boolean };

type GuidePage = {
  h1: string;
  heroText: string;
  ctas?: GuideCta[];
  sections?: GuideSection[];
  faq?: { question: string; answer: string }[];
};

/**
 * The how-to guide: the approved walkthrough, one Section per step in the site's own components.
 * Its working steps read in the 80ch column with the page's index beside them; the step's points are the site's cards.
 */
const guideFigures: Record<string, [string, string]> = {
  "prepare-the-page": ["/images/flat-score.jpg", "A flat score with straight staff lines"],
  "check-before-export": ["/sample-score.png", "Original two-bar score for checking the pitches before export"],
  "where-reading-fails": ["/images/bound-score.jpg", "Bound sheet music with notation near the fold"],
};

export default function HowToGuidePage() {
  const page = content("how-to-convert-sheet-music-to-midi") as unknown as GuidePage;
  const sections = page.sections ?? [];
  const example = sections.find(s => s.id === "what-you-actually-get")?.items?.[2];
  const primary = (page.ctas ?? []).find((cta) => cta.primary) ?? page.ctas?.[0];
  const faq = page.faq ?? [];

  return (
    <>
      <SiteHeader config={siteConfig} />
      <main id="main">
        <Section id="guide" title={page.h1} lead={rich(page.heroText)} level={1}>
          {primary ? (
            <a className="btn btn-primary" href={primary.href || "/"}>
              {primary.label}
            </a>
          ) : null}
        </Section>
        {sections.map((s) => (
          <Section key={s.id} id={s.id} title={s.title}>
            {guideFigures[s.id] ? (
              <div className="section-split">
                <div className="ss-flow"><div className="doc-faq"><p>{rich(s.body)}</p></div></div>
                <figure className="section-figure">
                  <img src={guideFigures[s.id][0]} alt={guideFigures[s.id][1]} loading="lazy" />
                </figure>
              </div>
            ) : <div className="doc-faq"><p>{rich(s.body)}</p></div>}
            {s.items?.length ? (
              <Cards>
                {s.items.filter(item => item !== example).map((item) => (
                  <div key={item.title} className="card">
                    <h3>{item.title}</h3>
                    <p>{rich(item.body)}</p>
                  </div>
                ))}
              </Cards>
            ) : null}
            {s.id === "what-you-actually-get" && example && (
              <div className="section-split">
                <div className="ss-flow">
                  <h3>{example.title}</h3>
                  <ol>{example.body.split(/ (?=Before editing|Bar 1:|Choose Download MIDI)/).map(step => <li key={step}>{rich(step)}</li>)}</ol>
                </div>
                <figure className="section-figure">
                  <img src="/sample-roll.svg" alt="Piano roll with two identical descending groups of four one-beat notes" />
                </figure>
              </div>
            )}
          </Section>
        ))}
        {faq.length ? (
          <Section id="faq" title="Questions">
            <FaqSchema items={faq} />
              <Faq items={faq.map((f) => ({ question: f.question, answer: rich(f.answer) }))} />
          </Section>
        ) : null}
        <Section id="next" title="Where to go next">
          <p>
            {rich(
              "Bringing a longer piece? [Compare the multi-page plans](/pricing/) before the pages pile up, read [how your files are handled](/privacy/) before you scan a page you share, and [write to us](/contact/) if a page reads in a way this guide does not explain.",
            )}
          </p>
        </Section>
      </main>
      <SiteFooter config={siteConfig} />
    </>
  );
}
