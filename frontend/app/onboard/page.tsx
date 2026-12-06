import type { Metadata } from "next";
import { OnboardView } from "./OnboardView";

export const metadata: Metadata = { title: "Placement" };

export default function Page() {
  return <OnboardView />;
}
