import { siteConfig } from "@/lib/site-config";
import { Container, Section } from "@/components/Layout";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import CheckoutReview from "@/components/site/CheckoutReview";
import CheckoutNotice from "@/components/site/CheckoutNotice";
import { content } from "@/lib/content";
import { rich } from "@/components/site/Inline";
import { Inline } from "@/components/site/Inline";

type Faq = { question: string; answer: string };

export default function CheckoutPage() {
  const c = content("checkout") as {
    h1: string;
    heroText: string;
    sections: { id: string; title: string; body: string }[];
    faq: Faq[];
  };
  const before = c.sections.find((s) => s.id === "before-paying");

  return (
    <>
      <SiteHeader config={siteConfig} />
      <main id="main">
        <Container>
          <Section id="plan-review" tone="plain">
            <h1>{c.h1}</h1>
            <p style={{ maxWidth: "68ch" }}>{rich(c.heroText)}</p>
            <CheckoutReview beforeBody={before ? before.body : ""} />
            <CheckoutNotice />
            {before && (
              <p id={before.id} style={{ maxWidth: "68ch", marginTop: 14 }}>
                <Inline text={before.body} />
              </p>
            )}
          </Section>
        </Container>
        <Section id="faq" tone="surface">
          <Container>
            <h2>Questions</h2>
            <div className="doc-faq">
              {c.faq.map((f) => (
                <details key={f.question}>
                  <summary>{f.question}</summary>
                  <p>{rich(f.answer)}</p>
                </details>
              ))}
            </div>
          </Container>
        </Section>
      </main>
      <SiteFooter config={siteConfig} />
    </>
  );
}
