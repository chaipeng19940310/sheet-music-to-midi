import { siteConfig } from "@/lib/site-config";
import { Container, Section } from "@/components/Layout";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import BillingToggle from "@/components/site/BillingToggle";
import { content } from "@/lib/content";
import { rich } from "@/components/site/Inline";

type Faq = { question: string; answer: string };
type PricingSection = {
  id: string;
  title: string;
  body: string;
  items?: { title: string; body: string }[];
  table?: { columns: string[]; rows: { cells: string[] }[]; lastCheckedAt?: string };
};


export default function PricingPage() {
  const c = content("pricing") as {
    h1: string;
    heroText: string;
    sections: PricingSection[];
    faq: Faq[];
  };
  const plans = c.sections.find((s) => s.id === "plans");
  const comparison = c.sections.find((s) => s.id === "comparison");
  const faqSection = c.sections.find((s) => s.id === "faq");

  return (
    <>
      <SiteHeader config={siteConfig} />
      <main id="main">
        <Container>
          <Section id="plans" tone="plain">
            <h1>{c.h1}</h1>
            <p style={{ maxWidth: "68ch" }}>{rich(c.heroText)}</p>
            <BillingToggle
              monthly={
                <div className="plan-grid">
                  <div className="plan">
                    <p className="plan-name">Free</p>
                    <p className="plan-price">$0</p>
                    <p className="plan-terms">No account, no monthly limit.</p>
                    <ul>
                      <li>1 page per project</li>
                      <li>Unlimited pages per month</li>
                      <li>Hear, correct and download MIDI</li>
                    </ul>
                    <a className="btn btn-primary" href="/#converter">Convert a page free</a>
                  </div>
                  <div className="plan featured">
                    <p className="plan-name">Teacher</p>
                    <p className="plan-price">$7.99<small>/month</small></p>
                    <p className="plan-terms">$0 today for eligible new customers — 7-day trial, then $7.99/month.</p>
                    <ul>
                      <li>10 pages per project</li>
                      <li>60 pages per month</li>
                      <li>Multi-page score in one MIDI file</li>
                    </ul>
                    <span className="btn btn-disabled" aria-disabled="true">Coming soon — Start Teacher trial</span>
                  </div>
                  <div className="plan">
                    <p className="plan-name">Studio</p>
                    <p className="plan-price">$14.99<small>/month</small></p>
                    <p className="plan-terms">Billed monthly. Cancel anytime.</p>
                    <ul>
                      <li>30 pages per project</li>
                      <li>200 pages per month</li>
                      <li>Separate practice files by part in one batch</li>
                    </ul>
                    <span className="btn btn-disabled" aria-disabled="true">Coming soon — Choose monthly Studio</span>
                  </div>
                </div>
              }
              yearly={
                <div className="plan-grid">
                  <div className="plan">
                    <p className="plan-name">Free</p>
                    <p className="plan-price">$0</p>
                    <p className="plan-terms">No account, no monthly limit.</p>
                    <ul>
                      <li>1 page per project</li>
                      <li>Unlimited pages per month</li>
                      <li>Hear, correct and download MIDI</li>
                    </ul>
                    <a className="btn btn-primary" href="/#converter">Convert a page free</a>
                  </div>
                  <div className="plan featured">
                    <p className="plan-name">Teacher</p>
                    <p className="plan-price">$6.58<small>/month equivalent</small></p>
                    <p className="plan-terms">Save 18% — billed $79 yearly.</p>
                    <ul>
                      <li>10 pages per project</li>
                      <li>60 pages per month</li>
                      <li>Multi-page score in one MIDI file</li>
                    </ul>
                    <span className="btn btn-disabled" aria-disabled="true">Coming soon — Choose yearly Teacher</span>
                  </div>
                  <div className="plan">
                    <p className="plan-name">Studio</p>
                    <p className="plan-price">$12.42<small>/month equivalent</small></p>
                    <p className="plan-terms">Save 17% — billed $149 yearly.</p>
                    <ul>
                      <li>30 pages per project</li>
                      <li>200 pages per month</li>
                      <li>Separate practice files by part in one batch</li>
                    </ul>
                    <span className="btn btn-disabled" aria-disabled="true">Coming soon — Choose yearly Studio</span>
                  </div>
                </div>
              }
            />
            {plans && <p>{rich(plans.body)}</p>}
            {faqSection && <p>{rich(faqSection.body)}</p>}
          </Section>
        </Container>
        {comparison?.table && (
          <Section id="comparison" tone="surface">
            <Container>
              <h2>{comparison.title}</h2>
              <p style={{ maxWidth: "68ch" }}>{rich(comparison.body)}</p>
              <div className="compare-wrap">
                <table className="compare-table">
                  <thead>
                    <tr>
                      {comparison.table.columns.map((col) => (
                        <th key={col} scope="col">{col}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {comparison.table.rows.map((r, i) => (
                      <tr key={i}>
                        {r.cells.map((cell, j) => (
                          <td key={j}>{cell}</td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
                {comparison.table.lastCheckedAt && (
                  <p style={{ fontSize: "0.85rem", color: "var(--muted)" }}>
                    Checked <time dateTime={comparison.table.lastCheckedAt}>{comparison.table.lastCheckedAt.slice(0, 10)}</time>
                  </p>
                )}
              </div>
            </Container>
          </Section>
        )}
        <Section id="faq" tone="plain">
          <Container>
            <h2>Billing questions</h2>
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
