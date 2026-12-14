import { siteConfig } from "@/lib/site-config";
import { Fragment, type ReactNode } from "react";
import { Faq, Container, Section } from "@/components/Layout";
import { SiteHeader, SiteFooter } from "./SiteChrome";
import { Inline, rich } from "./Inline";

type Faq = { question: string; answer: string };

type SectionT = {
  id: string;
  title: string;
  body: string;
  items?: { title: string; body: string }[];
  steps?: { title: string; body: string }[];
  table?: {
    columns: string[];
    rows: { cells: string[] }[];
    lastCheckedAt?: string;
  };
};

/** Shared skeleton for the legal / doc pages: hero, sections in approved order, FAQ, back-to-tool close. */
export default function DocPage({
  h1,
  heroText,
  sections,
  faq,
  closing,
  tabulateFrom,
  children,
}: {
  h1: string;
  heroText: string;
  sections: SectionT[];
  faq?: Faq[];
  tabulateFrom?: string;
  closing?: { flush?: boolean; text: string; href: string; label: string };
  children?: ReactNode;
}) {
  const firstTable = tabulateFrom ? sections.findIndex(s => s.id === tabulateFrom) : -1;
  const prose = firstTable < 0 ? sections : sections.slice(0, firstTable);
  const billing = sections[firstTable];
  return (
    <>
      <SiteHeader config={siteConfig} />
      <main id="main">
        <Container>
          <div className="doc-head">
            <h1>{h1}</h1>
            <p>
              <Inline text={heroText} />
            </p>
          </div>
        </Container>

        {prose.map((s) => (
          <Fragment key={s.id}>
            <Section id={s.id} title={s.title}>
              <p>
                <Inline text={s.body} />
              </p>
              {(s.items ?? s.steps)?.map((it) => (
                <div key={it.title} className="card" style={{ marginBottom: 12 }}>
                  <h3>{it.title}</h3>
                  <p>
                    <Inline text={it.body} />
                  </p>
                </div>
              ))}
            </Section>
            {s.table && (
              <Section>
                  <div className="compare-wrap ss-scroll">
                    <table className="compare-table">
                      <thead>
                        <tr>
                          {s.table.columns.map((c) => (
                            <th key={c} scope="col">
                              {c}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {s.table.rows.map((r, i) => (
                          <tr key={i}>
                            {r.cells.map((c, j) => (
                              <td key={j}>{c}</td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    {s.table.lastCheckedAt && (
                      <p style={{ fontSize: "0.85rem", color: "var(--muted)" }}>
                        Checked <time dateTime={s.table.lastCheckedAt}>{s.table.lastCheckedAt.slice(0, 10)}</time>
                      </p>
                    )}
                  </div>
              </Section>
            )}
          </Fragment>
        ))}
        {billing && (
          <>
            <Section id={billing.id} title={billing.title}>
              <p><Inline text={billing.body} /></p>
              <PolicyTable rows={billing.items ?? []} label={billing.title} />
            </Section>
            <Section>
              <PolicyTable rows={sections.slice(firstTable + 1)} label={h1} />
            </Section>
          </>
        )}
        {children && <Container>{children}</Container>}
        {faq && faq.length > 0 && (
          <Container>
            <h2>Questions</h2>
            <Faq items={faq.map((f) => ({ question: f.question, answer: <Inline text={f.answer} /> }))} />
          </Container>
        )}
        {closing && (
          <Section band>
            <div className={closing.flush ? "ss-stack" : "closing"}>
              <p>{closing.text}</p>
              <a className="btn btn-primary" style={closing.flush ? { alignSelf: "start" } : undefined} href={closing.href || "#"}>
                {closing.label}
              </a>
            </div>
          </Section>
        )}
      </main>
      <SiteFooter config={siteConfig} />
    </>
  );
}

export { rich };

function PolicyTable({ rows, label }: { rows: { id?: string; title: string; body: string }[]; label: string }) {
  return (
    <div className="compare-wrap ss-scroll">
      <table className="compare-table" aria-label={label}>
        <tbody>
          {rows.map(row => (
            <tr id={row.id} key={row.title}>
              <th scope="row">{row.title}</th>
              <td><Inline text={row.body} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
