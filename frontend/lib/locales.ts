/** The languages the front door and the course are available in. Everything behind "Go deeper" is English only. */
export const LOCALES = ["en", "hi", "kn"] as const;
export type Locale = (typeof LOCALES)[number];
export const LOCALE_NAMES: Record<Locale, string> = { en: "English", hi: "हिन्दी", kn: "ಕನ್ನಡ" };
export const TRANSLATED: Locale[] = ["hi", "kn"];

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
