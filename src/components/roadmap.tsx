"use client";

import { Check, ChevronDown, Hourglass, Lock, Play } from "lucide-react";
import { useState } from "react";
import { allLessons, lessonState, units } from "@/content/course";
import { useProgress } from "@/lib/progress";
import { Bar, ButtonLink, Card, PageTitle } from "./ui";

const filters = [["all", "Tất cả"], ["todo", "Chưa học"], ["done", "Đã xong"]] as const;
type Filter = (typeof filters)[number][0];

export function Roadmap() {
  const done = useProgress((s) => s.lessons);
  const [filter, setFilter] = useState<Filter>("all");
  const count = allLessons.filter((l) => done[l.id] !== undefined).length;
  const counts = { all: allLessons.length, todo: allLessons.length - count, done: count };
  const visible = (id: string) => filter === "all" || (filter === "done") === (done[id] !== undefined);

  return (
    <>
      <PageTitle title="Lộ trình">Toàn bộ {units.length} chặng, {allLessons.length} bài, từ người mới tới đồ án 3D.</PageTitle>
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
            <details key={unit.number} open={unit.number <= 2} className="group rounded-3xl border-2 border-b-4 border-line bg-card">
              <summary className="flex list-none items-center gap-4 rounded-3xl p-5 [&::-webkit-details-marker]:hidden">
                <span className="grid size-12 shrink-0 place-items-center rounded-2xl text-xl font-black text-white" style={{ background: `color-mix(in srgb, ${unit.color}, black 14%)` }}>{unit.number}</span>
                <span className="min-w-0 flex-1">
                  <span className="block text-lg font-black">{unit.title}</span>
                  <span className="block text-sm text-muted">{unit.summary}</span>
                </span>
                <span className="text-sm font-bold text-muted">{finished}/{unit.lessons.length}</span>
                <ChevronDown className="shrink-0 text-muted transition-transform group-open:rotate-180" />
              </summary>
              <ol className="border-t-2 border-line px-5">
                {lessons.map((l) => {
                  const state = lessonState(l.id, done);
                  const open = state === "done" || state === "current";
                  const Icon = state === "done" ? Check : state === "soon" ? Hourglass : state === "locked" ? Lock : Play;
                  return (
                    <li key={l.id} className={`flex min-h-16 items-center gap-4 border-b-2 border-line py-3 last:border-0 ${open ? "" : "text-muted"}`}>
                      <Icon size={20} className={state === "done" ? "text-good-ink" : ""} />
                      <span className="flex-1">
                        <span className="block font-bold">{l.title}</span>
                        <span className="text-sm text-muted">
                          Khoảng {l.minutes} phút
                          {state === "done" && `, điểm cao nhất ${done[l.id]}%`}
                          {state === "locked" && ", học xong bài trước để mở"}
                          {state === "soon" && ", đang soạn"}
                        </span>
                      </span>
                      {open && <ButtonLink href={`/lesson/${l.id}`} tone={state === "done" ? "plain" : "brand"} aria-label={`${state === "done" ? "Học lại" : "Học"}: ${l.title}`}>{state === "done" ? "Học lại" : "Học"}</ButtonLink>}
                    </li>
                  );
                })}
              </ol>
            </details>
          );
        })}
      </div>
    </>
  );
}
