import type { Metadata } from "next";
import { NuanceList } from "./NuanceList";

export const metadata: Metadata = { title: "Nuance labs" };

export default function Page() {
  return <NuanceList />;
}
