import type { Metadata } from "next";
import { ChapterView } from "./ChapterView";

export const metadata: Metadata = { title: "From model to assistant" };

export default function Page() {
  return <ChapterView />;
}
