import type { Metadata } from "next";
import { chapterMetadata } from "@/lib/chapter-meta";
import { ChapterView } from "@/app/course/everyday-ai/ChapterView";

export async function generateMetadata({ params }: PageProps<"/[lang]/course/everyday-ai">): Promise<Metadata> {
  return chapterMetadata((await params).lang, "everyday-ai");
}

export default function Page() {
  return <ChapterView />;
}
