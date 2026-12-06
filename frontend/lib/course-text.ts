"use client";

/** The course's text (chapter titles, blurbs, tries, takeaways, routes) in the reader's language. */
import en from "@/messages/en/course.json";
import hi from "@/messages/hi/course.json";
import kn from "@/messages/kn/course.json";
import { useMessages } from "./i18n";

export type ChapterText = { title: string; blurb: string; tries: Record<string, string>; points: string[] };
export type RouteText = { title: string; text: string; then: string };

export function useCourseText() {
  const m = useMessages({ en, hi, kn });
  return {
    index: m.index,
    chapter: (id: string) => (m.chapters as Record<string, ChapterText>)[id],
    route: (id: string) => (m.routes as Record<string, RouteText>)[id],
  };
}
