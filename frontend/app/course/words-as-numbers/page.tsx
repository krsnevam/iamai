import { chapterMetadata } from "@/lib/chapter-meta";
import { ChapterView } from "./ChapterView";

export const metadata = chapterMetadata("en", "words-as-numbers");

export default function Page() {
  return <ChapterView />;
}
