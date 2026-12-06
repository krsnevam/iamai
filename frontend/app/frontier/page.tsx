import type { Metadata } from "next";
import { MapView } from "./MapView";

export const metadata: Metadata = { title: "Frontier map" };

export default function Page() {
  return <MapView />;
}
