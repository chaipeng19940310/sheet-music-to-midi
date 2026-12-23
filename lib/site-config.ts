import configJson from "./site-config.json";

export type NavItem = { label: string; href: string };
export type FooterGroup = { title: string; links: NavItem[] };

export const siteRoutes = configJson.routes.map(r=>({...r,key:r.contentKey}));
export type Route = typeof siteRoutes[number];
export type Locale = {code:string;ogLocale?:string;routes:Route[];brandName?:string;title:string;description:string};
export const siteConfig = {...configJson,googleSiteVerification:process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION,name:configJson.brandName,routes:siteRoutes,locales:configJson.locales as Locale[]};
export type SiteConfig = typeof siteConfig;
export default siteConfig;
export const normalizeRoutePath=(p:string)=>('/'+p+'/').replace(/\/{2,}/g,'/');
export const resolveRoute=(p:string)=>{const route=siteRoutes.find(r=>normalizeRoutePath(r.path)===normalizeRoutePath(p));return route?{route,locale:undefined}:null};
export const localePublicPath=(code:string,p:string)=>normalizeRoutePath(code+'/'+p);
export const absoluteSiteUrl=(p:string)=>new URL(p, process.env.NEXT_PUBLIC_SITE_URL||'https://'+siteConfig.domain).href;
export const isPreviewDeployment=()=>process.env.NEXT_PUBLIC_BUILD_ENV==='preview';
export const hreflangAlternates=(_p:string):{hrefLang:string;href:string}[]=>[];
export const ogLocaleFor=(lang:string,override?:string)=>override||(lang==='en'?'en_US':lang.replace('-','_'));
export const localeNav=(_:Locale)=>siteConfig.nav;
export const localeNavGroups=(_:Locale)=>siteConfig.navGroups;
export const localeNavMore=(_:Locale)=>siteConfig.navMore;

export type SiteLocale=Locale;
export const findRoute=(path:string)=>resolveRoute(path)?.route;
