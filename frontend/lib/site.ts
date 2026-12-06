import type { Metadata } from "next";
import { localePath, READY as LOCALES, type Locale } from "./locales";

/**
 * The public address of the site, needed for link previews, the sitemap and language links.
 * Set FP_SITE_URL when the site has its own domain; on Vercel the production address is used otherwise.
 */
export const SITE_URL = (
  process.env.FP_SITE_URL ??
  (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000")
).replace(/\/$/, "");

/** The picture a shared link shows in WhatsApp, LinkedIn and the like, in the reader's language. */
export const shareImage = (locale: Locale) => ({ url: `/share/${locale}.png`, width: 1200, height: 630 });

/**
 * Tells search engines that a translated page exists in every language, so a Hindi search finds the Hindi page.
 * `path` is the English address, for example "/course/attention".
 */
export function languageLinks(locale: Locale, path: string): Metadata["alternates"] {
  return {
    canonical: localePath(locale, path),
    languages: { ...Object.fromEntries(LOCALES.map((l) => [l, localePath(l, path)])), "x-default": path },
  };
}
