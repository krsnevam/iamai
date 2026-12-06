import { chapterMetadata } from "@/lib/chapter-meta";
import { ChapterView } from "./ChapterView";

export const metadata = chapterMetadata("en", "how-a-machine-learns");

export default function Page() {
  return <ChapterView />;
}
