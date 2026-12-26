"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { challenges } from "@/content/challenges";
import { lessonState, nextLesson, units, type Lesson, type LessonState } from "@/content/course";
import { useProgress } from "@/lib/progress";
import { useHydrated } from "@/lib/use-hydrated";
import { Cubi, UNIT_HATS } from "./art/cubi";
import { Icon, type IconName } from "./art/icon";
import { PropDefs } from "./art/props";
import { stopX, stopY, WorldArt, worldHeight, WORLDS } from "./art/world";

/** Phiến đá hình khối, sáng từ trái. */
function Tile({ top, side, icon, iconColor, big }: { top: string; side: string; icon?: IconName; iconColor?: string; big?: boolean }) {
  const w = big ? 124 : 100;
  return (
    <span className="relative block transition-transform duration-150 group-hover:-translate-y-1 group-active:translate-y-1" style={{ width: w, height: w * 0.72 }}>
      <svg viewBox="0 0 100 72" className="absolute inset-0 size-full" aria-hidden>
        <path d="M4 44c6-6 82-10 96-2 4 14-26 30-50 30S-4 58 4 44Z" fill="#1c1430" opacity=".2" />
        <g strokeWidth="6" strokeLinejoin="round">
          <path d="M5 27 50 48v18L6 44Z" fill={side} stroke={side} />
          <path d="M95 26 50 48v18l44-22Z" fill={`color-mix(in srgb, ${side}, #1c1430 28%)`} stroke={`color-mix(in srgb, ${side}, #1c1430 28%)`} />
          <path d="M50 5 95 26 50 48 5 27Z" fill={top} stroke={top} />
        </g>
        <path d="M14 26 49 10" stroke="#fff" strokeWidth="3.5" strokeLinecap="round" opacity=".6" />
      </svg>
      {icon && <Icon name={icon} size={big ? 42 : 34} className={`absolute top-[12%] left-1/2 -translate-x-1/2 ${iconColor}`} />}
    </span>
  );
}

function Stop({ x, y, label, children }: { x: number; y: number; label: React.ReactNode; children: React.ReactNode }) {
  return (
    <li className="absolute left-1/2 w-40" style={{ top: y - 40, transform: `translateX(calc(-50% + ${x}px))` }}>
      <div className="flex flex-col items-center gap-1">{children}{label}</div>
    </li>
  );
}
const tag = "max-w-40 rounded-lg bg-white px-2.5 py-1 text-center text-sm leading-snug font-bold text-balance text-[#2b2140]";

function LessonStop({ lesson, state, here, color, side }: { lesson: Lesson; state: LessonState; here: boolean; color: string; side: number }) {
  const [x, y] = [stopX(lesson.index - 1, side), stopY(lesson.index - 1)];
  const label = <span className={`${tag} ${state === "locked" ? "opacity-85" : ""}`}>{lesson.title}</span>;
  if (state === "locked") {
    return <Stop x={x} y={y} label={label}><span className="sr-only">Chưa mở khóa:</span><Tile top="#d5cfdf" side="#a69db6" icon="lock" iconColor="text-[#7c7290]" /></Stop>;
  }
  const done = state === "done";
  return (
    <li className="absolute left-1/2 w-40" style={{ top: y - 40, transform: `translateX(calc(-50% + ${x}px))` }}>
      <Link href={`/lesson/${lesson.id}`} aria-label={`${done ? "Học lại" : lesson.boss && !here ? "Thi vượt" : "Học"}: ${lesson.title}`} data-here={here || undefined} className="group relative flex flex-col items-center gap-1 rounded-2xl">
        <Tile big={lesson.boss} top={done ? "#ffd04f" : here ? "#ffffff" : color} side={done ? "#d99a12" : here ? "#b9b0d6" : `color-mix(in srgb, ${color}, #1c1430 30%)`} icon={here ? undefined : done ? "check" : lesson.boss ? "crown" : "play"} iconColor={done ? "text-[#8a5a00]" : "text-white"} />
        {here && <span className="animate-hop absolute -top-[56px] left-1/2 -ml-[46px]"><Cubi className="w-[92px]" hat={UNIT_HATS[lesson.unit - 1]} /></span>}
        {label}
        {here && <span className="rounded-lg bg-brand px-4 pt-1.5 pb-1 font-display font-bold text-white">Học tiếp</span>}
        {lesson.boss && !done && !here && <span className="rounded-lg bg-[#2b2140] px-3 pt-1 pb-0.5 font-display text-sm font-bold text-white">Thi vượt chặng</span>}
      </Link>
    </li>
  );
}

export function LearnMap() {
  const done = useProgress((s) => s.lessons);
  const solved = useProgress((s) => s.challenges);
  const hydrated = useHydrated();
  const current = nextLesson(done);
  const root = useRef<HTMLDivElement>(null);

  // Mở bản đồ là thấy ngay chỗ đang học
  useEffect(() => {
    const here = root.current?.querySelector("[data-here]");
    if (hydrated && here && here.getBoundingClientRect().top > window.innerHeight * 0.7) here.scrollIntoView({ block: "center" });
  }, [hydrated]);

  return (
    <div ref={root} className="overflow-hidden pb-20 lg:pb-0" style={{ background: WORLDS[7].ground }}>
      <PropDefs />
      <h1 className="sr-only">Bản đồ học tập</h1>
      {units.map((unit, u) => {
        const side = u % 2 ? -1 : 1;
        const games = challenges.filter((c) => c.unit === unit.number);
        const stops = unit.lessons.length + (games.length ? 1 : 0);
        const allSolved = games.every((g) => solved.includes(g.id));
        const count = unit.lessons.filter((l) => done[l.id] !== undefined).length;
        return (
          <section key={unit.number} aria-labelledby={`unit-${unit.number}`} className="relative" style={{ height: worldHeight(stops) }}>
            <WorldArt index={u} side={side} stops={stops} />
            <header className="absolute top-14 left-1/2 w-[min(25rem,calc(100%-2rem))] -translate-x-1/2">
              <div className="relative rounded-[14px_20px_16px_22px] px-6 pt-4 pb-3.5 text-center text-white" style={{ background: `color-mix(in srgb, ${unit.color}, #1c1430 32%)`, transform: `rotate(${side * -0.8}deg)` }}>
                <p className="text-sm font-semibold">Chặng {unit.number}, {unit.world}{count > 0 && ` (${count}/5)`}</p>
                <h2 id={`unit-${unit.number}`} className="text-[1.7rem] leading-tight font-extrabold">{unit.title}</h2>
              </div>
            </header>
            <ol>
              {unit.lessons.map((lesson) => (
                <LessonStop key={lesson.id} lesson={lesson} state={lessonState(lesson.id, done)} here={current?.id === lesson.id} color={unit.color} side={side} />
              ))}
              {games.length > 0 && (
                <li className="absolute left-1/2 w-44" style={{ top: stopY(5) - 40, transform: `translateX(calc(-50% + ${stopX(5, side)}px))` }}>
                  <Link href={`/workshop?c=${(games.find((g) => !solved.includes(g.id)) ?? games[0]).id}`} className="group flex flex-col items-center gap-1 rounded-2xl">
                    <Tile big top={allSolved ? "#ffd04f" : "#38b6a5"} side={allSolved ? "#d99a12" : "#1f7f73"} icon={allSolved ? "check" : "tool"} iconColor={allSolved ? "text-[#8a5a00]" : "text-white"} />
                    <span className={tag}>Làm game: {games.map((g) => g.title).join(", ")}</span>
                  </Link>
                </li>
              )}
            </ol>
          </section>
        );
      })}
    </div>
  );
}
