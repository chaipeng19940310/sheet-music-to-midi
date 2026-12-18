import { FAQJsonLd } from "next-seo";

export default function FaqSchema({ items }: { items: { question: string; answer: string }[] }) {
  return items.length ? <FAQJsonLd questions={items} /> : null;
}
