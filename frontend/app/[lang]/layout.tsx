import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { LocaleProvider } from "@/lib/i18n";
import { isLocale, LANGUAGES, TRANSLATED } from "@/lib/locales";
import { shareImage } from "@/lib/site";
import HOME from "@/messages/all/home";


/** The front door and the course in each language of messages/languages.json (/hi, /kn, …). English lives at the plain addresses. */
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
      <div lang={lang} className={LANGUAGES[lang].tall ? "tall-script" : undefined}>{children}</div>
    </LocaleProvider>
  );
}
