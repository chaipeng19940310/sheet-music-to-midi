import FaqSchema from "@/components/site/FaqSchema";
import { Faq, Container, Section } from "@/components/Layout";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import BillingToggle, { Period } from "@/components/site/BillingToggle";
import CheckoutNotice from "@/components/site/CheckoutNotice";
import BillingNotice from "@/components/site/BillingNotice";
import OfferTerms from "@/components/site/OfferTerms";
import RealResults from "@/components/site/RealResults";
import PlanBuy from "@/components/site/PlanBuy";
import PriceView from "@/components/site/PriceView";
import { rich } from "@/components/site/Inline";
import { siteConfig } from "@/lib/site-config";
import { content } from "@/lib/content";
import type { PageContent } from "@/lib/content";

type PricingCta = {
  label: string;
  href: string;
  primary?: boolean;
  action?: string;
  product?: string;
};

type PricingTable = {
  caption?: string;
  columns: string[];
  rows: { cells: string[] }[];
  lastCheckedAt?: string;
};

type PricingSection = {
  id: string;
  title: string;
  body: string;
  items?: { title: string; body: string }[];
  table?: PricingTable;
};

function PlanCta({ cta }: { cta: PricingCta }) {
  if (!cta.href) {
    return <p className="plan-terms">{cta.label}</p>;
  }
  if (cta.action === "checkout" && cta.product) {
    return (
      <PlanBuy
        label={cta.label}
        href={cta.href}
        product={cta.product}
        primary={cta.primary}
        moment="page"
        where="pricing"
      />
    );
  }
  return (
    <a className={cta.primary ? "btn btn-primary" : "ghost-btn"} href={cta.href || "#"}>
      {cta.label}
    </a>
  );
}

type PlanCopy = { title: string; body: string };

function PlanCard({ monthly, annual, cta, yearlyCta, featured }: {
  monthly: PlanCopy; annual: PlanCopy; cta?: PricingCta; yearlyCta?: PricingCta; featured?: boolean;
}) {
  // Share the feature list only when both billing periods promise the same benefits.
  const features = monthly.body.split(". ").at(-1) ?? "";
  const shared = features.includes("•") && annual.body.endsWith(features) ? features : "";
  const terms = (plan: PlanCopy) => rich(plan.body.slice(0, plan.body.length - shared.length));
  return (
    <div className={featured ? "plan featured" : "plan"}>
      <h3 className="plan-name"><Period>{monthly.title}</Period><Period annual>{annual.title}</Period></h3>
      <p className="plan-terms"><Period>{terms(monthly)}</Period><Period annual>{terms(annual)}</Period> {shared}</p>
      {cta && <Period><PlanCta cta={cta} /></Period>}
      {yearlyCta && <Period annual><PlanCta cta={yearlyCta} /></Period>}
    </div>
  );
}

export default function PricingPage() {
  const page = content("pricing") as PageContent;
  const config = siteConfig;
  const sections = (page.sections ?? []) as PricingSection[];
  const ctas = (page.ctas ?? []) as PricingCta[];
  const plans = sections.find((s) => s.id === "plans");
  const comparison = sections.find((s) => s.id === "comparison");
  const faqSection = sections.find((s) => s.id === "faq");
  const planItems = plans?.items ?? [];
  const freeItem = { title: "Free", body: "$0. Recognize one page per project." };
  const [teacherMonthly, teacherYearly, studioMonthly, studioYearly] = planItems;

  const ctaFor = (product: string): PricingCta | undefined =>
    ctas.find((c) => c.product === product);
  const extraCtas = ctas.filter((c) => !c.product);

  const freeCard = (
    <div className="plan">
      {freeItem ? <h3 className="plan-name">{freeItem.title}</h3> : null}
      {freeItem ? <p className="plan-terms">{rich(freeItem.body)}</p> : null}
      <a className="ghost-btn" href="/#converter">Convert a page free</a>
    </div>
  );

  const grid = (
    <div className="plan-grid">
      {freeCard}
      {teacherMonthly && teacherYearly && <PlanCard featured monthly={teacherMonthly} annual={teacherYearly} cta={ctaFor("teacher")} yearlyCta={ctaFor("teacher-year")} />}
      {studioMonthly && studioYearly && <PlanCard monthly={studioMonthly} annual={studioYearly} cta={ctaFor("studio")} yearlyCta={ctaFor("studio-year")} />}
    </div>
  );

  return (
    <>
      <SiteHeader config={config} />
      <main id="main">
        <Section id="plans" title={page.h1} lead={rich(page.heroText ?? "")} level={1}>
            <CheckoutNotice />
            <PriceView where="pricing" />
            <BillingToggle>{grid}</BillingToggle>
            <BillingNotice />
            <OfferTerms />
            <RealResults />
            <p className="plan-manage">
              <a className="ghost-btn" href="/api/pay/portal" data-shipsite-billing-portal="">
                Manage or cancel your subscription
              </a>
            </p>
            {extraCtas.map((cta) => (
              <PlanCta key={cta.label} cta={cta} />
            ))}
            {plans ? <p>{rich(plans.body)}</p> : null}
        </Section>
        {comparison?.table ? (
          <Section id="comparison" title={comparison.title} band>
              <p>{rich(comparison.body)}</p>
              <div
                className="compare-wrap"
                tabIndex={0}
                role="region"
                aria-label="Plan allowance comparison"
              >
                <table className="compare-table">
                  <thead>
                    <tr>
                      {comparison.table.columns.map((col) => (
                        <th key={col} scope="col">{col}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {comparison.table.rows.map((row, i) => (
                      <tr key={i}>
                        {row.cells.map((cell, j) =>
                          j === 0 ? (
                            <th key={j} scope="row">{cell}</th>
                          ) : (
                            <td key={j}>{cell}</td>
                          )
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
          </Section>
        ) : null}
        {faqSection ? (
          <Section id="faq" title={faqSection.title}>
              <p>{rich(faqSection.body)}</p>
              <FaqSchema items={page.faq ?? []} />
              <Faq items={(page.faq ?? []).map((f) => ({ question: f.question, answer: rich(f.answer) }))} />
          </Section>
        ) : null}
      </main>
      <SiteFooter config={config} />
    </>
  );
}
