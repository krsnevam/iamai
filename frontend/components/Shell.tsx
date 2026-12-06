"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

const LINKS = [
  { href: "/course", label: "How AI works" },
  { href: "/kits", label: "Starter kits" },
  { href: "/learn", label: "Lessons" },
  { href: "/nuance", label: "Break the AI" },
  { href: "/frontier", label: "Open problems" },
  { href: "/bridge", label: "What can I work on?" },
  { href: "/projects", label: "My projects" },
];

export function StaticNav() {
  return (
    <nav className="nav" aria-label="Main">
      {LINKS.map((l) => <Link key={l.href} href={l.href}>{l.label}</Link>)}
    </nav>
  );
}

export function NavLinks() {
  const path = usePathname();
  const nav = useRef<HTMLElement>(null);

  // On narrow screens the nav scrolls sideways; keep the current section in view.
  useEffect(() => {
    const el = nav.current;
    const cur = el?.querySelector<HTMLElement>('[aria-current="page"]');
    if (el && cur) el.scrollLeft = Math.max(0, cur.offsetLeft - (el.clientWidth - cur.offsetWidth) / 2);
  }, [path]);

  return (
    <nav className="nav" aria-label="Main" ref={nav}>
      {LINKS.map((l) => (
        <Link key={l.href} href={l.href} aria-current={path === l.href || path.startsWith(l.href + "/") ? "page" : undefined}>
          {l.label}
        </Link>
      ))}
    </nav>
  );
}
