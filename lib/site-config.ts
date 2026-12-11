import configJson from "./site-config.json";

export type NavItem = { label: string; href: string };
export type FooterGroup = { title: string; links: NavItem[] };

export const siteConfig = {
  ...configJson,
  ogImage: null as string | null,
} as typeof configJson & { ogImage: string | null };

export type SiteConfig = typeof siteConfig;

export type Route = { path: string; key: string; lastModified?: string };

export const siteRoutes: Route[] = [
  { path: "/", key: "home" },
  { path: "/pricing/", key: "pricing" },
  { path: "/privacy/", key: "privacy" },
  { path: "/terms/", key: "terms" },
  { path: "/refund-policy/", key: "refund_policy" },
  { path: "/contact/", key: "contact" },
  { path: "/checkout/", key: "checkout" },
  {
    path: "/how-to-convert-sheet-music-to-midi/",
    key: "how-to-convert-sheet-music-to-midi",
    lastModified: "2026-12-11",
  },
];

export default siteConfig;
