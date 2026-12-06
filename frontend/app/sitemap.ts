import type { MetadataRoute } from "next";
import { CHAPTERS } from "@/lib/course";
import { localePath, READY as LOCALES } from "@/lib/locales";
import { SITE_URL } from "@/lib/site";

/** Every page a search engine should know about. Translated pages are listed once per language, linked to each other. */
export default function sitemap(): MetadataRoute.Sitemap {
  const translated = ["/", "/course", ...CHAPTERS.map((c) => `/course/${c.id}`)];
  const english = ["/about", "/explore", "/kits", "/frontier", "/nuance"];
  const at = (path: string) => `${SITE_URL}${path === "/" ? "" : path}`;
  return [
    ...translated.flatMap((path) =>
      LOCALES.map((l) => ({
        url: at(localePath(l, path)),
        alternates: { languages: Object.fromEntries(LOCALES.map((x) => [x, at(localePath(x, path))])) },
      })),
    ),
    ...english.map((path) => ({ url: at(path) })),
  ];
}
