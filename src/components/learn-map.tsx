"use client";

import { Check, Crown, Hourglass, Lock, Play } from "lucide-react";
import Link from "next/link";
import { lessonState, units, type Lesson, type LessonState } from "@/content/course";
import { useProgress } from "@/lib/progress";
import { Cubi } from "./cubi";

const OFFSETS = [0, 56, 84, 40, 0];

function Node({ lesson, state, color, side }: { lesson: Lesson; state: LessonState; color: string; side: number }) {
  const lit = state === "done" || state === "current";
  const Icon = state === "done" ? Check : state === "soon" ? Hourglass : state === "locked" ? Lock : lesson.index === 5 ? Crown : Play;
  // Dịch phần bên trong thay vì cả hàng, để hàng không tràn khỏi màn hình nhỏ
  const shift = { transform: `translateX(${side * OFFSETS[lesson.index - 1]}px)` };
  const block = (
    <>
      <span
        className={`grid size-18 place-items-center rounded-[22px] border-b-[7px] transition-transform ${lit ? "text-white group-hover:-translate-y-0.5 group-active:translate-y-1" : "border-line bg-card text-muted ring-2 ring-line"} ${state === "current" ? "ring-4 ring-offset-4 ring-offset-bg" : ""}`}
        style={lit ? { background: color, borderColor: `color-mix(in srgb, ${color}, black 28%)`, ["--tw-ring-color" as string]: color } : undefined}
      >
        <Icon size={30} strokeWidth={3} />
      </span>
      <span className={`w-40 text-center text-sm leading-snug text-balance font-bold ${lit ? "" : "text-muted"}`}>
        {lesson.title}
        {state === "soon" && <span className="block text-xs text-fire">Đang soạn</span>}
      </span>
    </>
  );
  return (
    <li className="relative flex justify-center">
      {lit ? (
        <Link href={`/lesson/${lesson.id}`} className="group flex flex-col items-center gap-3 rounded-3xl" style={shift}>
          {state === "current" && (
            <span className="animate-float rounded-xl border-2 border-line bg-card px-3 py-1 text-sm font-black text-brand-ink">Bắt đầu</span>
          )}
          {block}
        </Link>
      ) : (
        <div className="flex flex-col items-center gap-3" style={shift}>
          <span className="sr-only">{state === "soon" ? "Sắp có:" : "Chưa mở khóa:"}</span>
          {block}
        </div>
      )}
    </li>
  );
}

export function LearnMap() {
  const done = useProgress((s) => s.lessons);
  return (
    <div className="space-y-12">
      <h1 className="sr-only">Bản đồ học tập</h1>
      {units.map((unit, u) => {
        const side = u % 2 ? -1 : 1;
        return (
          <section key={unit.number} aria-labelledby={`unit-${unit.number}`}>
            <header className="rounded-3xl border-b-[6px] px-6 py-5 text-white" style={{ background: `color-mix(in srgb, ${unit.color}, black 14%)`, borderColor: `color-mix(in srgb, ${unit.color}, black 38%)` }}>
              <p className="text-sm font-bold">Chặng {unit.number}: {unit.world}</p>
              <h2 id={`unit-${unit.number}`} className="text-2xl font-black">{unit.title}</h2>
              <p className="mt-1">{unit.summary}</p>
            </header>
            <div className="relative mx-auto max-w-lg">
              {u % 2 === 0 && <Cubi className="absolute bottom-24 left-0 hidden w-28 sm:block" mood={u === 0 ? "cheer" : "happy"} />}
              <ol className="space-y-8 pt-9">
                {unit.lessons.map((lesson) => (
                  <Node key={lesson.id} lesson={lesson} state={lessonState(lesson.id, done)} color={unit.color} side={side} />
                ))}
              </ol>
            </div>
          </section>
        );
      })}
    </div>
  );
}
