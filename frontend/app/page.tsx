import type { Metadata } from "next";
import { languageLinks } from "@/lib/site";
import { HomeView } from "./HomeView";

export const metadata: Metadata = { alternates: languageLinks("en", "/") };

export default function Page() {
  return <HomeView />;
}
