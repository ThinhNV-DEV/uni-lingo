"use client";

import { ChevronDown } from "lucide-react";
import { useState } from "react";
import { challenges } from "@/content/challenges";
import { allLessons, lessonState, nextLesson, units } from "@/content/course";
import { useProgress } from "@/lib/progress";
import { Icon } from "./art/icon";
import { Prop, PropDefs, type PropName } from "./art/props";
import { WORLDS } from "./art/world";
import { Bar, ButtonLink, Card, PageTitle } from "./ui";

const COVER: PropName[] = ["palm", "tree", "windmill", "peak", "pixCastle", "tower", "gear", "rocket"];
const filters = [["all", "Tất cả"], ["todo", "Chưa học"], ["done", "Đã xong"]] as const;
type Filter = (typeof filters)[number][0];

const action = (boss: boolean, done: boolean, current: boolean) => (done ? "Học lại" : boss && !current ? "Thi vượt" : "Học");

export function Roadmap() {
  const done = useProgress((s) => s.lessons);
  const solved = useProgress((s) => s.challenges);
  const [filter, setFilter] = useState<Filter>("all");
  const count = allLessons.filter((l) => done[l.id] !== undefined).length;
  const counts = { all: allLessons.length, todo: allLessons.length - count, done: count };
  const visible = (id: string) => filter === "all" || (filter === "done") === (done[id] !== undefined);

  const current = nextLesson(done);

  return (
    <>
      <PropDefs />
      <PageTitle title="Lộ trình">Toàn bộ {units.length} chặng, {allLessons.length} bài, từ người mới tới đồ án 3D. Đã biết rồi? Thắng trận boss là qua thẳng chặng sau.</PageTitle>
      <Card className="mb-5">
        <p className="mb-2 flex justify-between font-bold"><span>Đã xong {count}/{allLessons.length} bài</span><span>{Math.round((count / allLessons.length) * 100)}%</span></p>
        <Bar value={count / allLessons.length} label="Tiến độ toàn khóa" />
      </Card>
      <div className="mb-5 flex flex-wrap gap-2" role="group" aria-label="Lọc bài học">
        {filters.map(([id, label]) => (
          <button key={id} type="button" aria-pressed={filter === id} onClick={() => setFilter(id)} className={`min-h-11 rounded-xl border-2 px-4 font-bold ${filter === id ? "border-brand bg-brand-soft text-brand-ink" : "border-line bg-card text-muted"}`}>
            {label} ({counts[id]})
          </button>
        ))}
      </div>
      {counts[filter] === 0 && <Card className="text-muted">Chưa có bài nào ở mục này.</Card>}
      <div className="space-y-4">
        {units.map((unit) => {
          const lessons = unit.lessons.filter((l) => visible(l.id));
          if (!lessons.length) return null;
          const finished = unit.lessons.filter((l) => done[l.id] !== undefined).length;
          return (
            <details key={unit.number} open={unit.number === (current?.unit ?? 1)} className="group overflow-hidden rounded-2xl border-2 border-line bg-card">
              <summary className="flex list-none items-center gap-3 p-0 pr-4 sm:gap-4 [&::-webkit-details-marker]:hidden">
                <svg viewBox="0 0 110 96" className="world-art h-24 w-16 shrink-0 sm:w-28" style={{ background: WORLDS[unit.number - 1].ground }} aria-hidden><Prop name={COVER[unit.number - 1]} x={52} y={86} s={0.68} /></svg>
                <span className="min-w-0 flex-1 py-3">
                  <span className="block font-display text-xl leading-tight font-bold">{unit.number}. {unit.title}</span>
                  <span className="hidden text-sm text-muted sm:block">{unit.summary}</span>
                </span>
                <span className="text-sm font-bold text-muted">{finished}/{unit.lessons.length}</span>
                <ChevronDown className="shrink-0 text-muted transition-transform group-open:rotate-180" />
              </summary>
              <ol className="border-t-2 border-line px-5">
                {lessons.map((l) => {
                  const state = lessonState(l.id, done);
                  const open = state !== "locked";
                  return (
                    <li key={l.id} className={`flex min-h-16 items-center gap-4 border-b-2 border-line py-3 last:border-0 ${open ? "" : "text-muted"}`}>
                      <Icon name={state === "done" ? "check" : state === "locked" ? "lock" : l.boss ? "crown" : "play"} size={22} className={state === "done" ? "text-good-ink" : state === "locked" ? "" : "text-brand-ink"} />
                      <span className="flex-1">
                        <span className="block font-bold">{l.title}</span>
                        <span className="text-sm text-muted">
                          Khoảng {l.minutes} phút
                          {state === "done" && `, điểm cao nhất ${done[l.id]}%`}
                          {state === "locked" && ", học xong bài trước để mở"}
                        </span>
                      </span>
                      {open && <ButtonLink href={`/lesson/${l.id}`} tone={l.id === current?.id ? "brand" : "plain"} aria-label={`${action(l.boss, state === "done", l.id === current?.id)}: ${l.title}`}>{action(l.boss, state === "done", l.id === current?.id)}</ButtonLink>}
                    </li>
                  );
                })}
                {filter === "all" && challenges.filter((c) => c.unit === unit.number).map((c) => (
                  <li key={c.id} className="flex min-h-16 items-center gap-4 border-b-2 border-line py-3 last:border-0">
                    <Icon name={solved.includes(c.id) ? "check" : "tool"} size={22} className="text-good-ink" />
                    <span className="flex-1"><span className="block font-bold">{c.title}</span><span className="text-sm text-muted">Viết code trong xưởng, +20 XP</span></span>
                    <ButtonLink href={`/workshop?c=${c.id}`} tone="plain" aria-label={`Làm: ${c.title}`}>Làm</ButtonLink>
                  </li>
                ))}
              </ol>
            </details>
          );
        })}
      </div>
    </>
  );
}
