import type { Metadata } from "next";
import { CourseView } from "./CourseView";

export const metadata: Metadata = { title: "How AI works" };

export default function Page() {
  return <CourseView />;
}
