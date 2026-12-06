import type { Metadata } from "next";
import { ChapterView } from "./ChapterView";

export const metadata: Metadata = { title: "What happens when you press send" };

export default function Page() {
  return <ChapterView />;
}
