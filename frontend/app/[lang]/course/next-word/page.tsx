import type { Metadata } from "next";
import { chapterMetadata } from "@/lib/chapter-meta";
import { ChapterView } from "@/app/course/next-word/ChapterView";

export async function generateMetadata({ params }: PageProps<"/[lang]/course/next-word">): Promise<Metadata> {
  return chapterMetadata((await params).lang, "next-word");
}

export default function Page() {
  return <ChapterView />;
}
