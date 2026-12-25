import { SiteEvents } from "@/components/SiteEvents";
import type { Metadata, Viewport } from "next";
import { buildMetadata } from "@/lib/meta";
import Analytics from "@/components/Analytics";
import PageView from "@/components/PageView";
import "./globals.css";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

export const metadata: Metadata = buildMetadata(
  "Sheet Music to MIDI: Free PDF and Photo Converter",
  "Convert printed PDF pages and score photos into playable, editable MIDI in your browser.",
  "/"
);

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <meta name="shipsite-version" content={process.env.NEXT_PUBLIC_SHIPSITE_VERSION_ID} />
        {/* Fonts are self-hosted (@font-face in globals.css, files in public/fonts/):
            the first paint never waits on an external stylesheet. */}
        <link
          rel="preload"
          href="/fonts/public-sans-latin.woff2"
          as="font"
          type="font/woff2"
          crossOrigin="anonymous"
        />
      </head>
      <body data-composition="native-authored">
        <Analytics />
        <SiteEvents />
        <PageView />
        <a className="skip-link" href="#main">Skip to content</a>
        {children}
      </body>
    </html>
  );
}
