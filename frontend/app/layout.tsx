import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono, Noto_Sans_Devanagari, Noto_Sans_Kannada } from "next/font/google";
import Link from "next/link";
import { Suspense } from "react";
import { Foot, NavLinks, StaticFoot, StaticNav } from "@/components/Shell";
import { shareImage, SITE_URL } from "@/lib/site";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });
// Hindi and Kannada text. Not preloaded: a browser only fetches these when a page actually shows that script.
const deva = Noto_Sans_Devanagari({ variable: "--font-deva", subsets: ["devanagari"], preload: false });
const knda = Noto_Sans_Kannada({ variable: "--font-knda", subsets: ["kannada"], preload: false });

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: "Frontier Path", template: "%s · Frontier Path" },
  description: "Understand how AI assistants work by playing with small working models, learn to use them well, and go deeper if you want to.",
  // What a shared link shows in WhatsApp, LinkedIn, Slack and the like.
  openGraph: {
    type: "website", siteName: "Frontier Path", title: "An AI assistant writes by guessing the next word. Try it.",
    description: "Understand AI by playing with it: 9 short chapters, no jargon, free, no account. Then go as deep as you like.",
    images: [shareImage("en")],
  },
  twitter: { card: "summary_large_image" },
  // Lets a phone keep the site on its home screen under this name.
  appleWebApp: { title: "Frontier Path" },
};

/** The colour a phone's browser bar takes, matching the page in light and dark. */
export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#faf9f6" },
    { media: "(prefers-color-scheme: dark)", color: "#151514" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} ${deva.variable} ${knda.variable}`}>
      <body>
        <a className="skip" href="#main">Skip to content</a>
        <header className="topbar">
          <div className="topbar-in">
            <Link className="brand" href="/">Frontier Path</Link>
            <Suspense fallback={<StaticNav />}>
              <NavLinks />
            </Suspense>
          </div>
        </header>
        <main id="main" className="main">{children}</main>
        <Suspense fallback={<StaticFoot />}>
          <Foot />
        </Suspense>
      </body>
    </html>
  );
}
