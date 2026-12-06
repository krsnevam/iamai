import type { Metadata } from "next";
import { ChapterView } from "./ChapterView";

export const metadata: Metadata = { title: "Guessing the next word" };

export default function Page() {
  return <ChapterView />;
}
