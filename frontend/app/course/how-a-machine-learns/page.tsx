import type { Metadata } from "next";
import { ChapterView } from "./ChapterView";

export const metadata: Metadata = { title: "How a machine learns" };

export default function Page() {
  return <ChapterView />;
}
