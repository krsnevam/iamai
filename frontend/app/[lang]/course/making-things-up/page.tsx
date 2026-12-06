import type { Metadata } from "next";
import { chapterMetadata } from "@/lib/chapter-meta";
import { ChapterView } from "@/app/course/making-things-up/ChapterView";

export async function generateMetadata({ params }: PageProps<"/[lang]/course/making-things-up">): Promise<Metadata> {
  return chapterMetadata((await params).lang, "making-things-up");
}

export default function Page() {
  return <ChapterView />;
}
