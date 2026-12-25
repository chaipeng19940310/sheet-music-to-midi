import FaqSchema from "@/components/site/FaqSchema";
import { Faq, Section, Cards } from "@/components/Layout";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { siteConfig } from "@/lib/site-config";
import { content } from "@/lib/content";
import { rich } from "@/components/site/Inline";

type GuideItem = { title: string; body: string; rows?: string[][] };

type GuideSection = {
  id: string;
  title: string;
  body: string;
  items?: GuideItem[];
  steps?: GuideItem[];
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
 * Figures carry their intrinsic width and height and ship as WebP, so the page never jumps as they load.
 */
const guideFigures: Record<string, [string, string, number, number]> = {
  "prepare-the-page": ["/images/flat-score.webp", "A flat score with straight staff lines", 1200, 750],
  "check-before-export": ["/sample-score.png", "Original two-bar score for checking the pitches before export", 1200, 300],
  "where-reading-fails": ["/images/bound-score.webp", "Bound sheet music with notation near the fold", 1200, 750],
};

/** A body may carry more than one paragraph; each \n\n break becomes its own <p>. */
function DocBody({ body }: { body: string }) {
  return (
    <div className="doc-faq">
      {body.split(/\n\n+/).map((para, i) => (
        <p key={i}>{rich(para)}</p>
      ))}
    </div>
  );
}

export default function HowToGuidePage() {
  const page = content("how-to-convert-sheet-music-to-midi") as unknown as GuidePage;
  const sections = page.sections ?? [];
  const example = sections.flatMap((s) => s.items ?? []).find((item) => item.rows?.length);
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
        {sections.map((s) => {
          const fig = guideFigures[s.id];
          const hasExample = example !== undefined && (s.items ?? []).includes(example);
          return (
            <Section key={s.id} id={s.id} title={s.title}>
              {fig ? (
                <div className="section-split">
                  <div className="ss-flow">
                    <DocBody body={s.body} />
                  </div>
                  <figure className="section-figure">
                    <img src={fig[0]} alt={fig[1]} width={fig[2]} height={fig[3]} loading="lazy" />
                  </figure>
                </div>
              ) : (
                <DocBody body={s.body} />
              )}
              {s.steps?.length ? <ol className="guide-steps">{s.steps.map(step => <li key={step.title}><h3>{step.title}</h3><DocBody body={step.body} /></li>)}</ol> : null}
              {s.items?.length ? (
                <Cards>
                  {s.items.filter((item) => item !== example).map((item) => (
                    <div key={item.title} className="card">
                      <h3>{item.title}</h3>
                      <p>{rich(item.body)}</p>
                    </div>
                  ))}
                </Cards>
              ) : null}
              {hasExample && example && (
                <>
                  <div className="section-split">
                    <div className="ss-flow">
                      <h3>{example.title}</h3>
                      <DocBody body={example.body} />
                    </div>
                    <figure className="section-figure">
                      <img src="/sample-roll.svg" alt="Piano roll with two identical descending groups of four one-beat notes" width={428} height={164} loading="lazy" />
                    </figure>
                  </div>
                  <div className="ss-scroll">
                    <table>
                      <thead>
                        <tr>
                          {example.rows![0].map((h) => (
                            <th key={h} scope="col">{h}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {example.rows!.slice(1).map((row, i) => (
                          <tr key={i}>
                            {row.map((cell, j) => (
                              <td key={j}>{cell}</td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </Section>
          );
        })}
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
