import type { Metadata } from "next";
import { KitsView } from "./KitsView";

export const metadata: Metadata = { title: "Starter kits" };

export default function Page() {
  return <KitsView />;
}
