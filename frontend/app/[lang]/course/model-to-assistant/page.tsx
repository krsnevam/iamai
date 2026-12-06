import type { Metadata } from "next";
import { chapterMetadata } from "@/lib/chapter-meta";
import { ChapterView } from "@/app/course/model-to-assistant/ChapterView";

export async function generateMetadata({ params }: PageProps<"/[lang]/course/model-to-assistant">): Promise<Metadata> {
  return chapterMetadata((await params).lang, "model-to-assistant");
}

export default function Page() {
  return <ChapterView />;
}
