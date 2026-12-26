"use client";

import { Code2, Dumbbell, Flame, Heart, Map, Moon, Route, Sun, User, Volume2, VolumeX, Zap } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { DAILY_GOAL, dayKey, regenHearts, streakOf, useProgress, weekOf } from "@/lib/progress";
import { useHydrated } from "@/lib/use-hydrated";
import { useNow } from "@/lib/use-now";
import { Logo } from "./cubi";
import { Bar, Card } from "./ui";

const nav = [
  { href: "/learn", label: "Học tập", icon: Map },
  { href: "/roadmap", label: "Lộ trình", icon: Route },
  { href: "/workshop", label: "Xưởng code", icon: Code2 },
  { href: "/practice", label: "Ôn tập", icon: Dumbbell },
  { href: "/profile", label: "Hồ sơ", icon: User },
];

function Toggles() {
  const { theme, sound, setTheme, setSound } = useProgress();
  const style = "grid size-11 place-items-center rounded-xl border-2 border-line bg-card text-muted hover:text-ink";
  return (
    <div className="flex gap-2">
      <button type="button" className={style} aria-label={theme === "dark" ? "Bật giao diện sáng" : "Bật giao diện tối"} onClick={() => setTheme(theme === "dark" ? "light" : "dark")}>
        {theme === "dark" ? <Sun size={20} /> : <Moon size={20} />}
      </button>
      <button type="button" className={style} aria-label={sound ? "Tắt âm thanh" : "Bật âm thanh"} onClick={() => setSound(!sound)}>
        {sound ? <Volume2 size={20} /> : <VolumeX size={20} />}
      </button>
    </div>
  );
}

export function useStats() {
  const progress = useProgress();
  const hydrated = useHydrated();
  const now = useNow();
  return {
    hydrated,
    xp: progress.xp,
    streak: hydrated ? streakOf(progress.days, now) : 0,
    hearts: regenHearts(progress, now.getTime()).hearts,
    today: hydrated ? (progress.days[dayKey(now)] ?? 0) : 0,
    week: hydrated ? weekOf(now).map((d) => ({ ...d, done: !!progress.days[d.key] })) : [],
  };
}

export function StatChips() {
  const { streak, xp, hearts } = useStats();
  const chip = "flex flex-1 items-center justify-center gap-1.5 rounded-xl px-3 py-2 font-extrabold tabular-nums";
  return (
    <div className="flex gap-2">
      <span className={`${chip} bg-fire-soft text-fire`} title="Số ngày học liên tiếp"><Flame size={20} aria-label="Streak" /> {streak}</span>
      <span className={`${chip} bg-brand-soft text-brand-ink`} title="Tổng XP"><Zap size={20} aria-label="XP" /> {xp}</span>
      <span className={`${chip} bg-bad-soft text-bad-ink`} title="Tim còn lại"><Heart size={20} aria-label="Tim" /> {hearts}</span>
    </div>
  );
}

function StatsPanel() {
  const { streak, today, week } = useStats();
  return (
    <aside className="sticky top-6 hidden w-80 shrink-0 space-y-5 self-start xl:block">
      <Card className="space-y-4">
        <StatChips />
        <div>
          <div className="mb-2 flex justify-between text-sm font-bold"><span>Mục tiêu ngày</span><span className="text-fire">{today}/{DAILY_GOAL} XP</span></div>
          <Bar value={today / DAILY_GOAL} label="Mục tiêu ngày" className="bg-fire" />
        </div>
      </Card>
      <Card>
        <h2 className="mb-3 flex justify-between font-extrabold">Tuần này <span className="text-fire">{streak} ngày liên tiếp</span></h2>
        <ol className="flex min-h-14 justify-between">
          {week.map((d) => (
            <li key={d.key} className={`text-center text-xs font-bold ${d.isToday ? "text-brand-ink" : "text-muted"}`}>
              {d.label}
              <span className={`mt-1.5 grid size-8 place-items-center rounded-lg border-2 ${d.done ? "border-transparent bg-fire-soft text-fire" : d.isToday ? "border-brand" : "border-line"}`}>
                {d.done && <Flame size={18} aria-label="Đã học" />}
              </span>
            </li>
          ))}
        </ol>
      </Card>
    </aside>
  );
}

export function Shell({ children }: { children: ReactNode }) {
  const path = usePathname();
  const wide = path.startsWith("/workshop");
  const active = (href: string) => path.startsWith(href);
  return (
    <div className="lg:pl-64">
      <nav aria-label="Chính" className="fixed inset-y-0 left-0 hidden w-64 flex-col border-r-2 border-line bg-card p-5 lg:flex">
        <Link href="/" className="mb-8"><Logo /></Link>
        <ul className="space-y-2">
          {nav.map(({ href, label, icon: Icon }) => (
            <li key={href}>
              <Link href={href} aria-current={active(href) ? "page" : undefined} className={`flex items-center gap-4 rounded-2xl border-2 px-4 py-3 font-extrabold ${active(href) ? "border-brand bg-brand-soft text-brand-ink" : "border-transparent text-muted hover:bg-bg"}`}>
                <Icon size={24} /> {label}
              </Link>
            </li>
          ))}
        </ul>
        <div className="mt-auto"><Toggles /></div>
      </nav>

      <header className="sticky top-0 z-20 flex items-center justify-between gap-3 border-b-2 border-line bg-card px-4 py-2 xl:hidden">
        <div className="w-full max-w-72"><StatChips /></div>
        <div className="lg:hidden"><Toggles /></div>
      </header>

      <div className={`mx-auto flex gap-8 px-4 pt-6 pb-28 lg:px-8 lg:pb-10 ${wide ? "max-w-[1500px]" : "max-w-5xl"}`}>
        <main className="min-w-0 flex-1">{children}</main>
        {!wide && <StatsPanel />}
      </div>

      <nav aria-label="Chính" className="fixed inset-x-0 bottom-0 z-20 border-t-2 border-line bg-card pb-[env(safe-area-inset-bottom)] lg:hidden">
        <ul className="flex">
          {nav.map(({ href, label, icon: Icon }) => (
            <li key={href} className="flex-1">
              <Link href={href} aria-current={active(href) ? "page" : undefined} className={`flex flex-col items-center gap-0.5 py-2.5 text-[11px] font-extrabold ${active(href) ? "text-brand-ink" : "text-muted"}`}>
                <Icon size={24} /> {label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
