import DocPage from "@/components/site/DocPage";
import { content } from "@/lib/content";

export default function CookiesLegalPage() {
  const c = content("cookies") as {
    h1: string;
    heroText: string;
    sections: never[];
    faq?: { question: string; answer: string }[];
  };
  return (
    <DocPage
      h1={c.h1}
      heroText={c.heroText}
      sections={c.sections}
      faq={c.faq}
      closing={{ text: "Sheet Music to MIDI", href: "/#converter", label: "Open the converter" }}
    />
  );
}
