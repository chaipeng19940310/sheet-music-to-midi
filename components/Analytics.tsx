import siteConfig from "@/lib/site-config.json";

type AnalyticsTags = {
  ga4?: string;
  clarity?: string;
  gtm?: string;
  plausible?: { src?: string; domain?: string };
};

const tags = (siteConfig as { analyticsTags?: AnalyticsTags }).analyticsTags ?? {};

export function AnalyticsHead() {
  return (
    <>
      {tags.ga4 ? (
        <>
          <script async src={`https://www.googletagmanager.com/gtag/js?id=${tags.ga4}`} />
          <script
            dangerouslySetInnerHTML={{
              __html: `window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','${tags.ga4}');`,
            }}
          />
        </>
      ) : null}
      {tags.gtm ? (
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src='https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);})(window,document,'script','dataLayer','${tags.gtm}');`,
          }}
        />
      ) : null}
      {tags.clarity ? (
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(c,l,a,r,i,t,y){c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);})(window,document,"clarity","script","${tags.clarity}");`,
          }}
        />
      ) : null}
      {tags.plausible?.src && tags.plausible?.domain ? (
        <script
          defer
          data-domain={tags.plausible.domain}
          src={tags.plausible.src}
        />
      ) : null}
    </>
  );
}

export function AnalyticsBody() {
  if (!tags.gtm) return null;
  return (
    <noscript>
      <iframe
        src={`https://www.googletagmanager.com/ns.html?id=${tags.gtm}`}
        height="0"
        width="0"
        style={{ display: "none", visibility: "hidden" }}
      />
    </noscript>
  );
}
