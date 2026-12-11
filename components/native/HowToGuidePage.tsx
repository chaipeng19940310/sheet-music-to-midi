import { Section, Cards } from "@/components/Layout";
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
export default function HowToGuidePage() {
  const page = content("how-to-convert-sheet-music-to-midi") as unknown as GuidePage;
  const sections = page.sections ?? [];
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
          <Section key={s.id} id={s.id} title={s.title} band={Boolean(s.items?.length)}>
            <p>{rich(s.body)}</p>
            {s.items?.length ? (
              <Cards>
                {s.items.map((item) => (
                  <div key={item.title} className="card">
                    <h3>{item.title}</h3>
                    <p>{rich(item.body)}</p>
                  </div>
                ))}
              </Cards>
            ) : null}
          </Section>
        ))}
        {faq.length ? (
          <Section id="faq" title="Questions">
            <div className="doc-faq">
              {faq.map((f) => (
                <details key={f.question}>
                  <summary>{f.question}</summary>
                  <p>{rich(f.answer)}</p>
                </details>
              ))}
            </div>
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
