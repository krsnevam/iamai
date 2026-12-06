"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

/** The front door has two places to go. Everything else lives behind "Go deeper" and only shows its menu once you are there. */
const MAIN = [
  { href: "/course", label: "How AI works" },
  { href: "/explore", label: "Go deeper" },
];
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

const under = (path: string, href: string) => path === href || path.startsWith(href + "/");

export function StaticNav() {
  return (
    <nav className="nav" aria-label="Main">
      {MAIN.map((l) => <Link key={l.href} href={l.href}>{l.label}</Link>)}
    </nav>
  );
}

export function NavLinks() {
  const path = usePathname();
  const sub = useRef<HTMLElement>(null);
  const deeper = [...DEEPER.map((l) => l.href), ...ALSO_DEEPER].some((h) => under(path, h));

  // On narrow screens the second row scrolls sideways; keep the current section in view.
  useEffect(() => {
    const el = sub.current;
    const cur = el?.querySelector<HTMLElement>('[aria-current="page"]');
    if (el && cur) el.scrollLeft = Math.max(0, cur.offsetLeft - (el.clientWidth - cur.offsetWidth) / 2);
  }, [path]);

  return (
    <>
      <nav className="nav" aria-label="Main">
        {MAIN.map((l) => (
          <Link key={l.href} href={l.href} aria-current={(l.href === "/explore" ? deeper : under(path, l.href)) ? "page" : undefined}>{l.label}</Link>
        ))}
      </nav>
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
