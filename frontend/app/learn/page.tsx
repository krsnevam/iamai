import type { Metadata } from "next";
import { LearnView } from "./LearnView";

export const metadata: Metadata = { title: "Your path" };

export default function Page() {
  return <LearnView />;
}
