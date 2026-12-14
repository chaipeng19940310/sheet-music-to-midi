import { siteConfig } from "@/lib/site-config";
import { Faq, Section } from "@/components/Layout";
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
        <Section id="plan-review" title={c.h1} lead={rich(c.heroText)} level={1}>
          <CheckoutReview />
          <CheckoutNotice />
          {before && (
            <p id={before.id} style={{ marginTop: 14 }}>
              <Inline text={before.body} />
            </p>
          )}
        </Section>
        <Section id="faq" title="Questions" band>
          <Faq items={c.faq.map((f) => ({ question: f.question, answer: rich(f.answer) }))} />
        </Section>
      </main>
      <SiteFooter config={siteConfig} />
    </>
  );
}
