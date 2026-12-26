import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { LessonScreen } from "@/components/lesson/lesson-screen";
import { allLessons, READY_LESSONS } from "@/content/course";
import { lessonContents } from "@/content/lessons";

export const dynamicParams = false;
export const generateStaticParams = () => READY_LESSONS.map((id) => ({ id }));

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  return { title: allLessons.find((l) => l.id === id)?.title };
}

export default async function Page({ params }: Props) {
  const lesson = lessonContents[(await params).id];
  if (!lesson) notFound();
  return <LessonScreen lesson={lesson} />;
}
