"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { isTranslatedPath, LOCALE_NAMES, localePath, READY, splitLocale } from "@/lib/locales";
import COMMON from "@/messages/all/common";


/** The front door has two places to go. Everything else lives behind "Go deeper" and only shows its menu once you are there. */
const DEEPER = [
  { href: "/kits", label: "Starter kits" },
  { href: "/learn", label: "Lessons" },
  { href: "/nuance", label: "Break the AI" },
  { href: "/frontier", label: "Open problems" },
  { href: "/bridge", label: "What can I work on?" },
  { href: "/projects", label: "My projects" },
];
/** Pages that belong to the deeper half without being in its menu. */
const ALSO_DEEPER = ["/explore", "/read", "/onboard", "/review"];

/** The list of open work on GitHub: where a visitor who wants to help can start. */
const HELP = "https://github.com/krsnevam/iamai/blob/main/ROADMAP.md";

const under = (path: string, href: string) => path === href || path.startsWith(href + "/");

export function StaticNav() {
  return (
    <nav className="nav" aria-label="Main">
      <Link href="/course">{COMMON.en.nav.course}</Link>
      <Link href="/explore">{COMMON.en.nav.deeper}</Link>
    </nav>
  );
}

export function NavLinks() {
  const { locale, path } = splitLocale(usePathname());
  const m = COMMON[locale];
  const sub = useRef<HTMLElement>(null);
  const deeper = [...DEEPER.map((l) => l.href), ...ALSO_DEEPER].some((h) => under(path, h));

  // The page's language, for screen readers, hyphenation and the Listen button.
  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  // On narrow screens the second row scrolls sideways; keep the current section in view.
  useEffect(() => {
    const el = sub.current;
    const cur = el?.querySelector<HTMLElement>('[aria-current="page"]');
    if (el && cur) el.scrollLeft = Math.max(0, cur.offsetLeft - (el.clientWidth - cur.offsetWidth) / 2);
  }, [path]);

  return (
    <>
      <nav className="nav" aria-label="Main" lang={locale}>
        <Link href={localePath(locale, "/course")} aria-current={under(path, "/course") ? "page" : undefined}>{m.nav.course}</Link>
        <Link href="/explore" aria-current={deeper ? "page" : undefined}>{m.nav.deeper}</Link>
      </nav>
      {isTranslatedPath(path) && (
        <nav className="langs" aria-label={m.nav.language}>
          {READY.map((l) => (
            <Link key={l} href={localePath(l, path)} lang={l} hrefLang={l} aria-current={l === locale ? "true" : undefined}>{LOCALE_NAMES[l]}</Link>
          ))}
        </nav>
      )}
      {deeper && (
        <nav className="subnav" aria-label="Go deeper" ref={sub}>
          {DEEPER.map((l) => (
            <Link key={l.href} href={l.href} aria-current={under(path, l.href) ? "page" : undefined}>{l.label}</Link>
          ))}
        </nav>
      )}
    </>
  );
}

function FootBody({ pathname }: { pathname: string }) {
  const { locale } = splitLocale(pathname);
  const m = COMMON[locale].foot;
  return (
    <footer className="foot row between" lang={locale}>
      <span>{m.privacy}</span>
      <span className="row"><Link href="/about">{m.about}</Link><Link href="/explore#your-data">{m.data}</Link><Link href="/review">{m.reviewers}</Link><a href={HELP} target="_blank" rel="noreferrer">{m.help} ↗</a></span>
    </footer>
  );
}

export const StaticFoot = () => <FootBody pathname="/" />;
export function Foot() {
  return <FootBody pathname={usePathname()} />;
}
