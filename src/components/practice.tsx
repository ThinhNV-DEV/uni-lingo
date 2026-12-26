"use client";

import { useState } from "react";
import type { LessonContent, Question } from "@/content/schema";
import { useProgress } from "@/lib/progress";
import { shuffle } from "@/lib/shuffle";
import { Cubi } from "./art/cubi";
import { Player } from "./lesson/player";
import { Button, ButtonLink, Card, PageTitle } from "./ui";

const SESSION_SIZE = 8;

export function Practice({ lessons }: { lessons: LessonContent[] }) {
  const { mistakes, lessons: done, resolveMistake, completePractice } = useProgress();
  const [session, setSession] = useState<Question[] | null>(null);
  const wrong = lessons.flatMap((l) => l.questions).filter((q) => mistakes.includes(q.id));
  const learned = lessons.filter((l) => done[l.id] !== undefined).flatMap((l) => l.questions);
  const start = (pool: Question[]) => setSession(shuffle(pool, String(Date.now())).slice(0, SESSION_SIZE));

  if (session) {
    return (
      <div className="fixed inset-0 z-50 overflow-y-auto bg-bg">
        <Player questions={session} usesHearts={false} onCorrect={resolveMistake} onFinish={completePractice} exitHref="/practice" onExit={() => setSession(null)} />
      </div>
    );
  }
  return (
    <>
      <PageTitle title="Ôn tập">Ôn xong một lượt nhận 10 XP và một tim. Trả lời sai ở đây không mất tim.</PageTitle>
      <Card className="flex flex-col items-center gap-5 py-10 text-center">
        <Cubi className="w-32" mood={wrong.length ? "happy" : "cheer"} />
        {wrong.length ? (
          <>
            <h2 className="text-xl font-bold">Bạn có {wrong.length} câu cần ôn</h2>
            <Button onClick={() => start(wrong)}>Ôn câu sai</Button>
          </>
        ) : learned.length ? (
          <>
            <h2 className="text-xl font-bold">Không còn câu sai nào!</h2>
            <Button onClick={() => start(learned)}>Ôn lại bài đã học</Button>
          </>
        ) : (
          <>
            <h2 className="text-xl font-bold">Chưa có gì để ôn</h2>
            <p className="text-muted">Học bài đầu tiên, câu nào sai sẽ xuất hiện ở đây.</p>
            <ButtonLink href="/learn">Đi học</ButtonLink>
          </>
        )}
      </Card>
    </>
  );
}
