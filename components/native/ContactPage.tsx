import { siteConfig } from "@/lib/site-config";
import { Section } from "@/components/Layout";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import ContactForm from "@/components/site/ContactForm";
import { content } from "@/lib/content";
import { rich } from "@/components/site/Inline";

type ContactSection = {
  id: string;
  title: string;
  body: string;
  items?: { title: string; body: string }[];
};

export default function ContactPage() {
  const c = content("contact") as { h1: string; heroText: string; sections: ContactSection[] };
  return (
    <>
      <SiteHeader config={siteConfig} />
      <main id="main" className="prose-page">
        <Section id="recognition" title={c.h1} lead={rich(c.heroText)} level={1}>
          <ContactForm />
        </Section>
        {c.sections.slice(1).map((s) => (
          <Section key={s.id} id={s.id} title={s.title} band>
            <p>{rich(s.body)}</p>
            {s.items && (
              <div className="ss-set">
                <div className="ss-cards" data-columns="1">
                  {s.items.map((it) => (
                    <div key={it.title} className="card">
                      <h3>{it.title}</h3>
                      <p>{rich(it.body)}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </Section>
        ))}
      </main>
      <SiteFooter config={siteConfig} />
    </>
  );
}
