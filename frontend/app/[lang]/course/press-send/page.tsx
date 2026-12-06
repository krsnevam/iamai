import type { Metadata } from "next";
import { chapterMetadata } from "@/lib/chapter-meta";
import { ChapterView } from "@/app/course/press-send/ChapterView";

export async function generateMetadata({ params }: PageProps<"/[lang]/course/press-send">): Promise<Metadata> {
  return chapterMetadata((await params).lang, "press-send");
}

export default function Page() {
  return <ChapterView />;
}
