import type { Metadata } from "next";
import { ReviewView } from "./ReviewView";

export const metadata: Metadata = { title: "Expert review" };

export default function Page() {
  return <ReviewView />;
}
