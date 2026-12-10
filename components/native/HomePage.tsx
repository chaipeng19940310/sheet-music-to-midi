import { siteConfig } from "@/lib/site-config";
import { Container, Section, Cards, Closing } from "@/components/Layout";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import ScoreTool from "./ScoreTool";
import { content } from "@/lib/content";
import { rich } from "@/components/site/Inline";
import PlanBuy from "@/components/site/PlanBuy";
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
              <p className="coming-soon plan-terms" style={{ marginTop: "0.75rem", textAlign: "center" }}>
                Paid plans are coming soon — the converter itself is free, no account needed.
              </p>
              <p className="plan-terms" style={{ marginTop: "0.75rem", textAlign: "center" }}>
                Privacy &amp; terms:{" "}
                <a href="/privacy/">Privacy Policy</a> ·{" "}
                <a href="/terms/">Terms of Service</a> ·{" "}
                <a href="/refund-policy/">Refund Policy</a>
              </p>
            </Container>
          </Section>
        )}
      </main>
      <SiteFooter config={siteConfig} />
    </>
  );
}
