import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { LocaleProvider } from "@/lib/i18n";
import { isLocale, TRANSLATED, type Locale } from "@/lib/locales";
import { shareImage } from "@/lib/site";
import hi from "@/messages/hi/home.json";
import kn from "@/messages/kn/home.json";

const HOME = { hi, kn } as Record<Locale, typeof hi>;

/** The front door and the course in Hindi (/hi) and Kannada (/kn). English lives at the plain addresses. */
export function generateStaticParams() {
  return TRANSLATED.map((lang) => ({ lang }));
}

export async function generateMetadata({ params }: LayoutProps<"/[lang]">): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang) || lang === "en") return {};
  const m = HOME[lang];
  return {
    description: m.free,
    openGraph: { type: "website", siteName: "Frontier Path", locale: lang, title: m.title, description: m.free, images: [shareImage(lang)] },
  };
}

export default async function Layout({ children, params }: LayoutProps<"/[lang]">) {
  const { lang } = await params;
  if (!isLocale(lang) || lang === "en") notFound();
  return (
    <LocaleProvider locale={lang}>
      <div lang={lang}>{children}</div>
    </LocaleProvider>
  );
}
