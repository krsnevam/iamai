import { chapterMetadata } from "@/lib/chapter-meta";
import { ChapterView } from "./ChapterView";

export const metadata = chapterMetadata("en", "everyday-ai");

export default function Page() {
  return <ChapterView />;
}
