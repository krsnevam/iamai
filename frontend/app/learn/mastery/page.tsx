import type { Metadata } from "next";
import { MasteryView } from "./MasteryView";

export const metadata: Metadata = { title: "Concepts and evidence" };

export default function Page() {
  return <MasteryView />;
}
