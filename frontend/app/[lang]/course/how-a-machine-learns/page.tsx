import type { Metadata } from "next";
import { chapterMetadata } from "@/lib/chapter-meta";
import { ChapterView } from "@/app/course/how-a-machine-learns/ChapterView";

export async function generateMetadata({ params }: PageProps<"/[lang]/course/how-a-machine-learns">): Promise<Metadata> {
  return chapterMetadata((await params).lang, "how-a-machine-learns");
}

export default function Page() {
  return <ChapterView />;
}
