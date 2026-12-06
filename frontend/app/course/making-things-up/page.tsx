import type { Metadata } from "next";
import { ChapterView } from "./ChapterView";

export const metadata: Metadata = { title: "Why AI makes things up" };

export default function Page() {
  return <ChapterView />;
}
