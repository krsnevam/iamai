"use client";

/**
 * Translations. Each part of the site keeps its text in messages/<language>/<name>.json, with the same shape in
 * every language. A component picks its language's copy with useMessages and writes it out with <Rich> where the
 * text carries **bold**, *emphasis* or a [link](/course).
 */
import Link from "next/link";
import { createContext, Fragment, useCallback, useContext, type ReactNode } from "react";
import { fill, localePath, type Locale } from "./locales";

const LocaleContext = createContext<Locale>("en");

export function LocaleProvider({ locale, children }: { locale: Locale; children: ReactNode }) {
  return <LocaleContext.Provider value={locale}>{children}</LocaleContext.Provider>;
}

export const useLocale = () => useContext(LocaleContext);

/** This language's copy of a message file: useMessages({ en, hi, kn }). */
export function useMessages<T>(byLocale: Record<Locale, T>): T {
  return byLocale[useLocale()];
}

/** Turns a site path into the same page in the reader's language: href("/course"). */
export function useHref() {
  const locale = useLocale();
  return useCallback((path: string) => localePath(locale, path), [locale]);
}

const TOKEN = /\*\*(.+?)\*\*|\*(.+?)\*|\[(.+?)\]\((.+?)\)/g;

/** A message with **bold**, *emphasis* and [links](/path), and {values} filled in. Links inside the site follow the reader's language. */
export function Rich({ text, vars }: { text: string; vars?: Record<string, string | number> }): ReactNode {
  const locale = useLocale();
  const src = fill(text, vars);
  const out: ReactNode[] = [];
  let last = 0;
  for (const m of src.matchAll(TOKEN)) {
    const at = m.index ?? 0;
    if (at > last) out.push(src.slice(last, at));
    if (m[1] !== undefined) out.push(<b key={at}>{m[1]}</b>);
    else if (m[2] !== undefined) out.push(<i key={at}>{m[2]}</i>);
    else if (m[4].startsWith("/")) out.push(<Link key={at} href={localePath(locale, m[4])}>{m[3]}</Link>);
    else out.push(<a key={at} href={m[4]} target="_blank" rel="noreferrer">{m[3]}</a>);
    last = at + m[0].length;
  }
  if (last < src.length) out.push(src.slice(last));
  return <Fragment>{out}</Fragment>;
}
