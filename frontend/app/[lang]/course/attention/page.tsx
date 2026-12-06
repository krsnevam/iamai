import type { Metadata } from "next";
import { chapterMetadata } from "@/lib/chapter-meta";
import { ChapterView } from "@/app/course/attention/ChapterView";

export async function generateMetadata({ params }: PageProps<"/[lang]/course/attention">): Promise<Metadata> {
  return chapterMetadata((await params).lang, "attention");
}

export default function Page() {
  return <ChapterView />;
}
