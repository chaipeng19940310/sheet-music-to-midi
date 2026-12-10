import { siteConfig } from "@/lib/site-config";
import { Section, Cards, Closing } from "@/components/Layout";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import ScoreTool from "./ScoreTool";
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

function SectionBlock({ s, children }: { s: HomeSection; children?: ReactNode }) {
  return (
    <Section id={s.id} title={s.title} band>
      <p>{rich(s.body)}</p>
      {s.items && <SectionCards items={s.items} />}
      {s.steps && <SectionCards items={s.steps} />}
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
        <Section id="converter" title={c.h1} lead={c.heroText} level={1}>
          <ScoreTool />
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
              <>
                <a className="btn btn-primary" href="#converter">
                  {c.ctas?.[0]?.label ?? "Convert a page free"}
                </a>
                <p className="coming-soon plan-terms" style={{ marginTop: "0.75rem", textAlign: "center" }}>
                  Paid plans are coming soon — the converter itself is free, no account needed.
                </p>
              </>
            }
          />
        )}
      </main>
      <SiteFooter config={siteConfig} />
    </>
  );
}
