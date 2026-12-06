import type { Metadata } from "next";
import { ChapterView } from "./ChapterView";

export const metadata: Metadata = { title: "Fakes, scams and big claims" };

export default function Page() {
  return <ChapterView />;
}
