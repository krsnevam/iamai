import type { Metadata } from "next";
import { chapterMetadata } from "@/lib/chapter-meta";
import { ChapterView } from "@/app/course/claude-101/ChapterView";

export async function generateMetadata({ params }: PageProps<"/[lang]/course/claude-101">): Promise<Metadata> {
  return chapterMetadata((await params).lang, "claude-101");
}

export default function Page() {
  return <ChapterView />;
}
