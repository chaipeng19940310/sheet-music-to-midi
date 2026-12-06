import DocPage from "@/components/site/DocPage";
import { content } from "@/lib/content";

export default function PrivacyPage() {
  const c = content("privacy") as {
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
      closing={{ text: "Read a page before you convert it — the converter runs in your browser.", href: "/#converter", label: "Open the converter" }}
    />
  );
}
