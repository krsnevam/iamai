import Link from "next/link";
import type { ReactNode } from "react";
import { paperHref } from "@/lib/papers";

/** A link to a paper: arXiv papers open in the app's reader, other sources in a new tab. */
export function PaperLink({ url, children }: { url: string | null | undefined; children: ReactNode }) {
  const to = paperHref(url);
  if (!to) return <>{children}</>;
  return to.inApp ? <Link href={to.href}>{children}</Link> : <a href={to.href} target="_blank" rel="noreferrer">{children}</a>;
}
