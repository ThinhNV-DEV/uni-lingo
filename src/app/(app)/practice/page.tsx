import type { Metadata } from "next";
import { Practice } from "@/components/practice";
import { lessonContents } from "@/content/lessons";

export const metadata: Metadata = { title: "Ôn tập" };
export default function Page() {
  return <Practice lessons={Object.values(lessonContents)} />;
}
