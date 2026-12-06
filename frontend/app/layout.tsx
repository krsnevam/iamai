import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import Link from "next/link";
import { Suspense } from "react";
import { NavLinks, StaticNav } from "@/components/Shell";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: "Frontier Path", template: "%s · Frontier Path" },
  description: "Learn how modern AI works, see what it still can't do, and start working on one of those problems.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable}`}>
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
        <footer className="foot row between">
          <span>No accounts. Your progress stays in this browser; the server keeps none of it.</span>
          <span className="row"><Link href="/#your-data">Your data</Link><Link href="/review">For reviewers</Link></span>
        </footer>
      </body>
    </html>
  );
}
