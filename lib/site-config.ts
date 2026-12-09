import configJson from "./site-config.json";

export type NavItem = { label: string; href: string };
export type FooterGroup = { title: string; links: NavItem[] };

export const siteConfig = {
  ...configJson,
  ogImage: null as string | null,
} as typeof configJson & { ogImage: string | null };

export type SiteConfig = typeof siteConfig;

export type Route = { path: string; key: string };

export const siteRoutes: Route[] = [
  { path: "/", key: "home" },
  { path: "/pricing/", key: "pricing" },
  { path: "/privacy/", key: "privacy" },
  { path: "/terms/", key: "terms" },
  { path: "/refund-policy/", key: "refund_policy" },
  { path: "/contact/", key: "contact" },
  { path: "/checkout/", key: "checkout" },
];

export default siteConfig;
