import { chapterMetadata } from "@/lib/chapter-meta";
import { ChapterView } from "./ChapterView";

export const metadata = chapterMetadata("en", "next-word");

export default function Page() {
  return <ChapterView />;
}
