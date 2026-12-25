import configJson from "./site-config.json";

export type NavItem = { label: string; href: string };
export type FooterGroup = { title: string; links: NavItem[] };

export type Route = typeof configJson.routes[number];
export type SiteLocale = {code:string; ogLocale?:string; routes:Route[]; language:string; nav:NavItem[]};
export const siteConfig = {...configJson, googleSiteVerification:process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION, brandLogo:configJson.brandLogo || '/logo.svg', locales:configJson.locales as SiteLocale[]};
export type SiteConfig=typeof siteConfig;
export default siteConfig;
export const siteRoutes=siteConfig.routes.map(r=>({...r,key:r.contentKey}));
export const normalizeRoutePath=(path:string)=>'/'+path.split('/').filter(Boolean).join('/');
export const localePublicPath=(code:string,path:string)=>`/${code}${path}`;
export function resolveRoute(path:string){
 const route=siteRoutes.find(r=>normalizeRoutePath(r.path)===normalizeRoutePath(path));
 if(route)return {route,locale:undefined};
 for(const locale of siteConfig.locales){const localized=locale.routes.find(r=>normalizeRoutePath(localePublicPath(locale.code,r.path))===normalizeRoutePath(path));if(localized)return {route:localized,locale};}
}
export const isPreviewDeployment=()=>process.env.NEXT_PUBLIC_BUILD_ENV==='preview';
export const absoluteSiteUrl=(path:string)=>new URL(path,process.env.NEXT_PUBLIC_SITE_URL||`https://${siteConfig.domain}`).href;
export const localeNav=(locale:SiteLocale)=>locale.nav||siteConfig.nav;
export const localeNavGroups=(locale:SiteLocale)=>siteConfig.navGroups;
export const localeNavMore=(locale:SiteLocale)=>siteConfig.navMore;
export const ogLocaleFor=(code:string,explicit?:string)=>explicit||(code==='en'?'en_US':code.replace('-','_'));
export const hreflangAlternates=(path:string)=>siteConfig.locales.flatMap(l=>l.routes.filter(r=>r.path===path).map(r=>({hrefLang:l.code,href:absoluteSiteUrl(localePublicPath(l.code,r.path))})));
export const findRoute=(path:string)=>siteConfig.routes.find(r=>normalizeRoutePath(r.path)===normalizeRoutePath(path));
