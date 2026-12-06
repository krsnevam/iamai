import type { Metadata } from "next";
import { isLocale } from "@/lib/locales";
import { languageLinks } from "@/lib/site";
import { HomeView } from "../HomeView";

export async function generateMetadata({ params }: PageProps<"/[lang]">): Promise<Metadata> {
  const { lang } = await params;
  return { alternates: languageLinks(isLocale(lang) ? lang : "en", "/") };
}

export default function Page() {
  return <HomeView />;
}
