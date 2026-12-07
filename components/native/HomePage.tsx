import { siteConfig } from "@/lib/site-config";
import { Container, Section, Cards, Closing } from "@/components/Layout";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import ScoreTool from "./ScoreTool";
import CommerceCta from "@/components/site/CommerceCta";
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

function SectionBlock({ s, children }: { s: HomeSection; children?: ReactNode }) {
  return (
    <Section id={s.id} tone="surface">
      <Container>
        <h2>{s.title}</h2>
        <p style={{ maxWidth: "68ch" }}>{rich(s.body)}</p>
        {s.items && <Cards cards={s.items} />}
        {s.steps && <Cards cards={s.steps} />}
        {children}
      </Container>
    </Section>
  );
}

export default function HomePage() {
  const c = content();
  const sections = c.sections as HomeSection[];
  const byId = (id: string) => sections.find((s) => s.id === id);

  return (
    <>
      <SiteHeader config={siteConfig} />
      <main id="main">
        <Container>
          <Section id="converter" tone="plain">
            <h1>{c.h1}</h1>
            <p style={{ maxWidth: "68ch" }}>{c.heroText}</p>
            <ScoreTool />
          </Section>
        </Container>
        {sections
          .filter((s) => s.id !== "return")
          .map((s) => (
            <SectionBlock key={s.id} s={s} />
          ))}
        {byId("return") && (
          <Section id="return" tone="plain">
            <Container>
              <Closing
                title={byId("return")!.title}
                body={byId("return")!.body}
                cta={c.ctas?.[0]?.label ?? "Convert a page free"}
                href="#converter"
              />
              <p className="plan-terms" style={{ marginTop: "0.75rem", textAlign: "center" }}>
                <CommerceCta
                  className="ghost-btn"
                  href="/api/pay/checkout?plan=teacher&trial=1"
                  label="Start Teacher trial — 7 days free, then $7.99/mo"
                />
              </p>
            </Container>
          </Section>
        )}
      </main>
      <SiteFooter config={siteConfig} />
    </>
  );
}
