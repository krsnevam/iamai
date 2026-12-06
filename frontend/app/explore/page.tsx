import type { Metadata } from "next";
import { ExploreView } from "./ExploreView";

export const metadata: Metadata = { title: "Go deeper" };

export default function Page() {
  return <ExploreView />;
}
