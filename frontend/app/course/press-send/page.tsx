import { chapterMetadata } from "@/lib/chapter-meta";
import { ChapterView } from "./ChapterView";

export const metadata = chapterMetadata("en", "press-send");

export default function Page() {
  return <ChapterView />;
}
