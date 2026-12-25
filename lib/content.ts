import homeJson from "@/content/home.json";
import pricingJson from "@/content/pricing.json";
import privacyJson from "@/content/privacy.json";
import termsJson from "@/content/terms.json";
import refundJson from "@/content/refund-policy.json";
import contactJson from "@/content/contact.json";
import cookies from "@/content/cookies.json";
import refund from "@/content/refund.json";
import howToJson from "@/content/how-to-convert-sheet-music-to-midi.json";

export type HomeContent = {
  title: string;
  description: string;
  h1: string;
  heroText: string;
  ctas: { label: string; href: string; primary: boolean }[];
  sections: Record<string, unknown>[];
};

export type PageContent = {
  title: string;
  description: string;
  h1: string; hero?: {src:string};
  heroText?: string;
  sections?: {title:string;body:string;items?:{title:string;body:string}[];steps?:{title:string;body:string}[];table?:{lastCheckedAt?:string;rows:{observedAt?:string}[]}}[];
  faq?: { question: string; answer: string }[];
  schema?: Record<string, unknown>;
  ctas?: { label: string; href: string; primary: boolean }[];
};

const files: Record<string, unknown> = {
  home: homeJson,
  pricing: pricingJson,
  privacy: privacyJson,
  terms: termsJson,
  "refund-policy": refundJson,
  contact: contactJson,
  cookies, refund,
  "how-to-convert-sheet-music-to-midi": howToJson,
};

/** Read an approved content file. */
export function content<T = PageContent>(key = "home"): T {
  const raw = files[key];
  if (!raw) throw new Error(`Unknown content key: ${key}`);
  return raw as T;
}
export const sanitizePageContent = (page:PageContent):PageContent => ({...page, sections:Array.isArray(page.sections)?page.sections:[]});
export const contentFromRoute = (r?:import('./site-config').Route) => content(r?.contentKey);
export const youtubeEmbedSrc=(src:string)=>/^https:\/\/www\.youtube-nocookie\.com\/embed\/[\w-]{11}$/.test(src)?src:null;
