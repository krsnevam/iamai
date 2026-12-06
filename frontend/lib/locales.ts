import languages from "@/messages/languages.json";

/**
 * The languages the front door and the course are available in, from messages/languages.json. Everything behind
 * "Go deeper" is English only. A language marked "ready": false works at its address (/ta) for translators to check
 * their work, but is not offered in the language switch or to search engines yet.
 */
export type Locale = keyof typeof languages;
type Info = { name: string; speech: string; script?: string; tall?: boolean; ready: boolean };
export const LANGUAGES = languages as Record<Locale, Info>;
export const LOCALES = Object.keys(languages) as Locale[];
export const LOCALE_NAMES = Object.fromEntries(LOCALES.map((l) => [l, LANGUAGES[l].name])) as Record<Locale, string>;
/** Languages other than English, ready or not: each gets its own address. */
export const TRANSLATED = LOCALES.filter((l) => l !== "en");
/** Languages offered in the switch, the sitemap and to search engines. */
export const READY = LOCALES.filter((l) => LANGUAGES[l].ready);

export const isLocale = (x: string | undefined): x is Locale => LOCALES.includes(x as Locale);

/** The pages that exist in every language: the home page, the course list and the chapters. */
export const isTranslatedPath = (path: string) => path === "/" || path === "/course" || path.startsWith("/course/");

/** Split a browser path into its language and the path without the language prefix. */
export function splitLocale(pathname: string): { locale: Locale; path: string } {
  const [, first, ...rest] = pathname.split("/");
  if (first !== "en" && isLocale(first)) return { locale: first, path: `/${rest.join("/")}`.replace(/\/$/, "") || "/" };
  return { locale: "en", path: pathname || "/" };
}

/** The address of a page in a language. Pages that are not translated keep their English address. */
export function localePath(locale: Locale, path: string): string {
  const [bare, hash = ""] = path.split("#");
  if (locale === "en" || !isTranslatedPath(bare)) return path;
  return `/${locale}${bare === "/" ? "" : bare}${hash ? `#${hash}` : ""}`;
}

/** Put values into a message: fill("Step {i} of {n}", { i: 2, n: 7 }). */
export function fill(text: string, vars?: Record<string, string | number>): string {
  return vars ? text.replace(/\{(\w+)\}/g, (whole, k) => (k in vars ? String(vars[k]) : whole)) : text;
}
