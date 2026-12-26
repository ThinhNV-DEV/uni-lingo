"use client";

import { useState } from "react";
import { challenges } from "@/content/challenges";
import { allLessons, lessonState } from "@/content/course";
import type { LessonContent } from "@/content/schema";
import { useProgress } from "@/lib/progress";
import { useHydrated } from "@/lib/use-hydrated";
import { Cubi, UNIT_HATS } from "../art/cubi";
import { ButtonLink } from "../ui";
import { Intro } from "./intro";
import { Player } from "./player";

export function LessonScreen({ lesson }: { lesson: LessonContent }) {
  const hydrated = useHydrated();
  // Dựng Player sau khi đọc xong tiến độ để biết đây là bài mới hay bài học lại
  return hydrated ? <Loaded lesson={lesson} /> : <main className="min-h-dvh" aria-busy="true" />;
}

function Loaded({ lesson }: { lesson: LessonContent }) {
  const completeLesson = useProgress((s) => s.completeLesson);
  const [state] = useState(() => lessonState(lesson.id, useProgress.getState().lessons));
  const [introDone, setIntroDone] = useState(lesson.intro.length === 0);
  const info = allLessons.find((l) => l.id === lesson.id)!;
  const hat = UNIT_HATS[info.unit - 1];
  if (state === "locked") {
    return (
      <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center gap-4 px-5 text-center">
        <Cubi className="mx-auto w-36" />
        <h1 className="text-2xl font-bold">Bài này chưa mở khóa</h1>
        <p className="text-muted">Học xong bài trước để mở bài này.</p>
        <ButtonLink href="/learn">Về bản đồ</ButtonLink>
      </main>
    );
  }
  if (!introDone) return <Intro title={info.title} cards={lesson.intro} hat={hat} onDone={() => setIntroDone(true)} />;
  const game = info.boss ? challenges.find((c) => c.unit === info.unit) : undefined;
  return (
    <Player
      questions={lesson.questions}
      usesHearts={state !== "done"}
      onFinish={(score) => completeLesson(lesson.id, score)}
      exitHref="/learn"
      hat={hat}
      after={game && <ButtonLink href={`/workshop?c=${game.id}`} className="w-full">Làm game: {game.title}</ButtonLink>}
    />
  );
}
