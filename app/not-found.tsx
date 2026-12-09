import { siteConfig } from "@/lib/site-config";
import Link from "next/link";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";

export default function NotFound() {
  return (
    <>
      <SiteHeader config={siteConfig} currentPath="/404" />
      <main className="doc-main">
        <div className="doc-card" style={{ maxWidth: 560 }}>
          <h1>Page not found</h1>
          <p>That address does not exist on this site. The score converter lives on the home page.</p>
          <p>
            <Link className="btn btn-primary" href="/">
              Open the converter
            </Link>
          </p>
        </div>
      </main>
      <SiteFooter config={siteConfig} />
    </>
  );
}
