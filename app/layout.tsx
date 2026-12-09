import type { Metadata, Viewport } from "next";
import { buildMetadata } from "@/lib/meta";
import Analytics from "@/components/site/Analytics";
import PageViewTracker from "@/components/site/PageViewTracker";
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
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Public+Sans:wght@400;500;600;700&family=DM+Serif+Display&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>
        <a className="skip-link" href="#main">Skip to content</a>
        {children}
        <Analytics />
        <PageViewTracker />
      </body>
    </html>
  );
}
