import type { Metadata } from "next";
import { ChangelogView } from "./ChangelogView";

export const metadata: Metadata = { title: "Frontier changelog" };

export default function Page() {
  return <ChangelogView />;
}
