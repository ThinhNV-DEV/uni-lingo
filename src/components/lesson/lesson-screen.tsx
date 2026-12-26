"use client";

import { useState } from "react";
import type { LessonContent } from "@/content/schema";
import { lessonState } from "@/content/course";
import { useProgress } from "@/lib/progress";
import { useHydrated } from "@/lib/use-hydrated";
import { Cubi } from "../cubi";
import { ButtonLink } from "../ui";
import { Player } from "./player";

export function LessonScreen({ lesson }: { lesson: LessonContent }) {
  const hydrated = useHydrated();
  // Dựng Player sau khi đọc xong tiến độ để biết đây là bài mới hay bài học lại
  return hydrated ? <Loaded lesson={lesson} /> : <main className="min-h-dvh" aria-busy="true" />;
}

function Loaded({ lesson }: { lesson: LessonContent }) {
  const completeLesson = useProgress((s) => s.completeLesson);
  const [state] = useState(() => lessonState(lesson.id, useProgress.getState().lessons));
  if (state === "locked") {
    return (
      <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center gap-4 px-5 text-center">
        <Cubi className="mx-auto w-36" />
        <h1 className="text-2xl font-black">Bài này chưa mở khóa</h1>
        <p className="text-muted">Học xong bài trước để mở bài này.</p>
        <ButtonLink href="/learn">Về bản đồ</ButtonLink>
      </main>
    );
  }
  return <Player questions={lesson.questions} usesHearts={state !== "done"} onFinish={(score) => completeLesson(lesson.id, score)} exitHref="/learn" />;
}
