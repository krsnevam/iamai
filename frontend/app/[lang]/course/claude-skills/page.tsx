import type { Metadata } from "next";
import { chapterMetadata } from "@/lib/chapter-meta";
import { ChapterView } from "@/app/course/claude-skills/ChapterView";

export async function generateMetadata({ params }: PageProps<"/[lang]/course/claude-skills">): Promise<Metadata> {
  return chapterMetadata((await params).lang, "claude-skills");
}

export default function Page() {
  return <ChapterView />;
}
