import DocPage from "@/components/site/DocPage";
import { content } from "@/lib/content";

export default function RefundPolicyPage() {
  const c = content("refund-policy") as {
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
      closing={{ flush: true, text: "The free converter needs no subscription, so try it before choosing a plan.", href: "/#converter", label: "Try the free converter" }}
    />
  );
}
