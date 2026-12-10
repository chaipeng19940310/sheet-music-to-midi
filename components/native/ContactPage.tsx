import { siteConfig } from "@/lib/site-config";
import { Container, Section, Cards } from "@/components/Layout";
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
      <main id="main">
        <Container>
          <Section id="recognition" tone="plain">
            <h1>{c.h1}</h1>
            <p style={{ maxWidth: "68ch" }}>{rich(c.heroText)}</p>
            <ContactForm />
          </Section>
        </Container>
        {c.sections.slice(1).map((s) => (
          <Section key={s.id} id={s.id} tone="surface">
            <Container>
              <h2>{s.title}</h2>
              <p style={{ maxWidth: "68ch" }}>{rich(s.body)}</p>
              {s.items && <Cards cards={s.items} />}
            </Container>
          </Section>
        ))}
        <Section id="privacy-terms" tone="plain">
          <Container>
            <p>
              Read how we handle your data in our{" "}
              <a href="/privacy/">privacy policy</a>.
            </p>
          </Container>
        </Section>
      </main>
      <SiteFooter config={siteConfig} />
    </>
  );
}
