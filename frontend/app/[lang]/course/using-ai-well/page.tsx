import type { Metadata } from "next";
import { chapterMetadata } from "@/lib/chapter-meta";
import { ChapterView } from "@/app/course/using-ai-well/ChapterView";

export async function generateMetadata({ params }: PageProps<"/[lang]/course/using-ai-well">): Promise<Metadata> {
  return chapterMetadata((await params).lang, "using-ai-well");
}

export default function Page() {
  return <ChapterView />;
}
