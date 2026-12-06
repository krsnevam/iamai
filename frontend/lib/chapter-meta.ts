import type { Metadata } from "next";
import { isLocale, type Locale } from "./locales";
import { languageLinks, shareImage } from "./site";
import en from "@/messages/en/course.json";
import hi from "@/messages/hi/course.json";
import kn from "@/messages/kn/course.json";

const COURSE: Record<Locale, typeof en> = { en, hi, kn };

/** The browser-tab title, link-preview text and language links of a chapter in a language. */
export function chapterMetadata(lang: string, id: string): Metadata {
  const locale = isLocale(lang) ? lang : "en";
  const c = (COURSE[locale].chapters as Record<string, { title: string; blurb: string }>)[id];
  return {
    title: c.title,
    description: c.blurb,
    alternates: languageLinks(locale, `/course/${id}`),
    openGraph: { type: "article", siteName: "Frontier Path", locale, title: c.title, description: c.blurb, images: [shareImage(locale)] },
  };
}

/** The same for the course list. */
export function courseMetadata(lang: string): Metadata {
  const locale = isLocale(lang) ? lang : "en";
  const m = COURSE[locale].index;
  return {
    title: m.title,
    description: m.lede,
    alternates: languageLinks(locale, "/course"),
    openGraph: { type: "website", siteName: "Frontier Path", locale, title: m.title, description: m.lede, images: [shareImage(locale)] },
  };
}
