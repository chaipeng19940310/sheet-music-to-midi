import DocPage from "@/components/site/DocPage";
import { content } from "@/lib/content";

export default function TermsPage() {
  const c = content("terms") as {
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
      tabulateFrom="subscription-billing-and-cancellation"
      faq={c.faq}
      closing={{ text: "Use scores you have permission to convert, then check the notes by ear.", href: "/#converter", label: "Convert a page" }}
    />
  );
}
