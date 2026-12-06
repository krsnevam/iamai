import type { Metadata } from "next";
import { courseMetadata } from "@/lib/chapter-meta";
import { CourseView } from "../../course/CourseView";

export async function generateMetadata({ params }: PageProps<"/[lang]/course">): Promise<Metadata> {
  return courseMetadata((await params).lang);
}

export default function Page() {
  return <CourseView />;
}
