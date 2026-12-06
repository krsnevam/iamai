import type { Metadata } from "next";
import { ChapterView } from "./ChapterView";

export const metadata: Metadata = { title: "Attention" };

export default function Page() {
  return <ChapterView />;
}
