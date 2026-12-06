import { courseMetadata } from "@/lib/chapter-meta";
import { CourseView } from "./CourseView";

export const metadata = courseMetadata("en");

export default function Page() {
  return <CourseView />;
}
