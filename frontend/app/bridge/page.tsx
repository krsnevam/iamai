import type { Metadata } from "next";
import { BridgeView } from "./BridgeView";

export const metadata: Metadata = { title: "Bridge" };

export default function Page() {
  return <BridgeView />;
}
