import type { Metadata } from "next";
import { ChapterView } from "./ChapterView";

export const metadata: Metadata = { title: "Words as numbers" };

export default function Page() {
  return <ChapterView />;
}
