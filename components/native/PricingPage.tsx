import { Container, Section } from "@/components/Layout";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import BillingToggle from "@/components/site/BillingToggle";
import BillingNotice from "@/components/site/BillingNotice";
import PlanBuy from "@/components/site/PlanBuy";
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
      <PlanBuy label={cta.label} href={cta.href} product={cta.product} primary={cta.primary} />
    );
  }
  return (
    <a className={cta.primary ? "btn btn-primary" : "ghost-btn"} href={cta.href || "#"}>
      {cta.label}
    </a>
  );
}

function PlanCard({
  name,
  body,
  featured,
  cta,
}: {
  name: string;
  body: string;
  featured?: boolean;
  cta?: PricingCta;
}) {
  return (
    <div className={featured ? "plan featured" : "plan"}>
      <h3 className="plan-name">{name}</h3>
      <p className="plan-terms">{rich(body)}</p>
      {cta ? <PlanCta cta={cta} /> : null}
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
  const [freeItem, teacherMonthly, teacherYearly, studioMonthly, studioYearly] = planItems;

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

  const monthlyGrid = (
    <div className="plan-grid">
      {freeCard}
      {teacherMonthly ? (
        <PlanCard featured name={teacherMonthly.title} body={teacherMonthly.body} cta={ctaFor("teacher")} />
      ) : null}
      {studioMonthly ? (
        <PlanCard name={studioMonthly.title} body={studioMonthly.body} cta={ctaFor("studio")} />
      ) : null}
    </div>
  );

  const yearlyGrid = (
    <div className="plan-grid">
      {freeCard}
      {teacherYearly ? (
        <PlanCard featured name={teacherYearly.title} body={teacherYearly.body} cta={ctaFor("teacher-year")} />
      ) : null}
      {studioYearly ? (
        <PlanCard name={studioYearly.title} body={studioYearly.body} cta={ctaFor("studio-year")} />
      ) : null}
    </div>
  );

  return (
    <>
      <SiteHeader config={config} />
      <main id="main">
        <Container>
          <Section id="plans" tone="plain">
            <h1>{page.h1}</h1>
            <p style={{ maxWidth: "68ch" }}>{rich(page.heroText ?? "")}</p>
            <BillingToggle monthly={monthlyGrid} yearly={yearlyGrid} />
            <BillingNotice />
            {extraCtas.map((cta) => (
              <PlanCta key={cta.label} cta={cta} />
            ))}
            {plans ? <p>{rich(plans.body)}</p> : null}
            <p>
              Questions about billing or your data? See our{" "}
              <a href="/privacy/">privacy policy</a> and{" "}
              <a href="/terms/">terms of service</a>.
            </p>
          </Section>
        </Container>
        {comparison?.table ? (
          <Section id="comparison" tone="surface">
            <Container>
              <h2>{comparison.title}</h2>
              <p style={{ maxWidth: "68ch" }}>{rich(comparison.body)}</p>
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
              {comparison.table.lastCheckedAt ? (
                <p style={{ fontSize: "0.85rem", color: "var(--muted)" }}>
                  Checked{" "}
                  <time dateTime={comparison.table.lastCheckedAt}>
                    {comparison.table.lastCheckedAt.slice(0, 10)}
                  </time>
                </p>
              ) : null}
            </Container>
          </Section>
        ) : null}
        {faqSection ? (
          <Section id="faq" tone="plain">
            <Container>
              <h2>{faqSection.title}</h2>
              <p>{rich(faqSection.body)}</p>
              <a
                className="ghost-btn"
                href="/api/pay/portal"
                data-shipsite-billing-portal
                style={{ marginBottom: 14 }}
              >
                Manage or cancel your subscription
              </a>
              <div className="doc-faq">
                {(page.faq ?? []).map((f) => (
                  <details key={f.question}>
                    <summary>{f.question}</summary>
                    <p>{rich(f.answer)}</p>
                  </details>
                ))}
              </div>
            </Container>
          </Section>
        ) : null}
      </main>
      <SiteFooter config={config} />
    </>
  );
}
