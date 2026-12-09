import { siteConfig } from "@/lib/site-config";
import type { ReactNode } from "react";
import { Container, Section } from "@/components/Layout";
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
  children,
}: {
  h1: string;
  heroText: string;
  sections: SectionT[];
  faq?: Faq[];
  closing?: { text: string; href: string; label: string };
  children?: ReactNode;
}) {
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
        <Container>
          <div className="doc-body">
            {sections.map((s) => (
              <section key={s.id} id={s.id}>
                <h2>{s.title}</h2>
                <p>
                  <Inline text={s.body} />
                </p>
                {s.table && (
                  <div className="compare-wrap">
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
                )}
                {(s.items ?? s.steps)?.map((it) => (
                  <div key={it.title} className="card" style={{ marginBottom: 12 }}>
                    <h3>{it.title}</h3>
                    <p>
                      <Inline text={it.body} />
                    </p>
                  </div>
                ))}
              </section>
            ))}
            {children}
          </div>
        </Container>
        {faq && faq.length > 0 && (
          <Container>
            <div className="doc-faq">
              <h2>Questions</h2>
              {faq.map((f) => (
                <details key={f.question}>
                  <summary>{f.question}</summary>
                  <p>
                    <Inline text={f.answer} />
                  </p>
                </details>
              ))}
            </div>
          </Container>
        )}
        {closing && (
          <Container>
            <Section tone="plain">
              <div className="closing">
                <p>{closing.text}</p>
                <a className="btn btn-primary" href={closing.href || "#"}>
                  {closing.label}
                </a>
              </div>
            </Section>
          </Container>
        )}
      </main>
      <SiteFooter config={siteConfig} />
    </>
  );
}

export { rich };
