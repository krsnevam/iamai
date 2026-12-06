import type { Metadata } from "next";
import { chapterMetadata } from "@/lib/chapter-meta";
import { ChapterView } from "@/app/course/words-as-numbers/ChapterView";

export async function generateMetadata({ params }: PageProps<"/[lang]/course/words-as-numbers">): Promise<Metadata> {
  return chapterMetadata((await params).lang, "words-as-numbers");
}

export default function Page() {
  return <ChapterView />;
}
