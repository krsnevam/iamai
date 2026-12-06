import type { Metadata } from "next";
import { TestView } from "./TestView";

export const metadata: Metadata = { title: "Frontier explanation" };

export default function Page() {
  return <TestView />;
}
