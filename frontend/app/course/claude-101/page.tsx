import { chapterMetadata } from "@/lib/chapter-meta";
import { ChapterView } from "./ChapterView";

export const metadata = chapterMetadata("en", "claude-101");

export default function Page() {
  return <ChapterView />;
}
