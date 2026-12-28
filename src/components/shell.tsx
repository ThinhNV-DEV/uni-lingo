"use client";

import { Moon, Sun, Volume2, VolumeX } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { DAILY_GOAL, dayKey, regenHearts, streakOf, useProgress, weekOf } from "@/lib/progress";
import { useHydrated } from "@/lib/use-hydrated";
import { accountsEnabled, useAccount } from "@/lib/account";
import { useNow } from "@/lib/use-now";
import { Logo } from "./art/cubi";
import { Icon, type IconName } from "./art/icon";
import { Bar, ButtonLink } from "./ui";

const nav: { href: string; label: string; icon: IconName }[] = [
  { href: "/learn", label: "Học tập", icon: "map" },
  { href: "/roadmap", label: "Lộ trình", icon: "route" },
  { href: "/workshop", label: "Xưởng", icon: "code" },
  { href: "/practice", label: "Ôn tập", icon: "gym" },
  { href: "/profile", label: "Hồ sơ", icon: "user" },
];

function Toggles() {
  const { theme, sound, setTheme, setSound } = useProgress();
  const style = "grid size-11 place-items-center rounded-xl text-muted hover:text-ink";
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
  const chip = "flex items-center gap-1.5 font-display text-xl font-bold tabular-nums";
  return (
    <div className="flex justify-between gap-4">
      <span className={`${chip} text-fire`} title="Số ngày học liên tiếp"><Icon name="flame" size={28} label="Streak" /> {streak}</span>
      <span className={`${chip} text-brand-ink`} title="Tổng XP"><Icon name="bolt" size={26} label="XP" /> {xp}</span>
      <span className={`${chip} text-bad`} title="Tim còn lại"><Icon name="heart" size={26} label="Tim" /> {hearts}</span>
    </div>
  );
}

function StatsPanel() {
  const { streak, today, week, xp, hydrated } = useStats();
  const guest = useAccount((s) => s.ready && !s.user);
  const path = usePathname();
  return (
    <aside className="sticky top-0 hidden h-dvh w-80 shrink-0 space-y-8 border-l-2 border-line bg-card p-7 xl:block">
      <StatChips />
      <section>
        <h2 className="mb-2 flex items-baseline justify-between text-lg font-bold">Mục tiêu hôm nay <span className="font-sans text-sm text-muted">{today}/{DAILY_GOAL} XP</span></h2>
        <Bar value={today / DAILY_GOAL} label="Mục tiêu hôm nay" className="bg-sun" />
        <p className="mt-2 text-sm text-muted">{today >= DAILY_GOAL ? "Đủ rồi đó. Mai gặp lại nhé!" : "Xong khoảng ba bài là đủ."}</p>
      </section>
      <section>
        <h2 className="mb-3 text-lg font-bold">{streak ? `${streak} ngày liên tiếp` : "Bắt đầu chuỗi ngày học"}</h2>
        <ol className="flex min-h-14 justify-between">
          {week.map((d) => (
            <li key={d.key} className={`flex w-8 flex-col items-center gap-1 text-xs font-bold ${d.isToday ? "text-ink" : "text-muted"}`}>
              <Icon name="flame" size={30} className={d.done ? "text-fire" : "text-line"} label={d.done ? "Đã học" : undefined} />
              {d.label}
              {d.isToday && <span className="h-1 w-5 rounded-full bg-brand" />}
            </li>
          ))}
        </ol>
      </section>
      {accountsEnabled && hydrated && guest && xp > 0 && !path.startsWith("/account") && (
        <section>
          <h2 className="mb-1 text-lg font-bold">Giữ {xp} XP này nhé?</h2>
          <p className="mb-3 text-sm text-muted">Đăng nhập để học tiếp trên máy khác mà không mất gì.</p>
          <ButtonLink href="/account" tone="plain" className="w-full">Lưu tiến độ</ButtonLink>
        </section>
      )}
    </aside>
  );
}

export function Shell({ children }: { children: ReactNode }) {
  const path = usePathname();
  const wide = path.startsWith("/workshop");
  const map = path.startsWith("/learn");
  const active = (href: string) => path.startsWith(href);
  return (
    <div className={wide ? "flex h-dvh flex-col lg:pl-20" : "lg:pl-64"}>
      <nav aria-label="Chính" className={`fixed inset-y-0 left-0 hidden flex-col border-r-2 border-line bg-card lg:flex ${wide ? "w-20 px-2.5 py-5" : "w-64 p-5"}`}>
        <Link href="/" className={wide ? "mx-auto mb-6 w-9 overflow-hidden" : "mb-8"} aria-label="UniLingo"><Logo /></Link>
        <ul className="space-y-2">
          {nav.map(({ href, label, icon }) => (
            <li key={href}>
              <Link href={href} aria-current={active(href) ? "page" : undefined} className={`flex items-center rounded-2xl font-display leading-none font-bold ${wide ? "flex-col gap-1.5 py-2.5 text-[13px]" : "gap-4 px-4 pt-3.5 pb-3 text-lg"} ${active(href) ? "bg-sun text-[#2b2140]" : "text-muted hover:text-ink"}`}>
                <Icon name={icon} size={26} /> {label}
              </Link>
            </li>
          ))}
        </ul>
        <div className={`mt-auto ${wide ? "mx-auto [&>div]:flex-col [&>div]:gap-0" : ""}`}><Toggles /></div>
      </nav>

      <header className="sticky top-0 z-20 flex items-center justify-between gap-3 border-b-2 border-line bg-card px-4 py-2 xl:hidden">
        <div className="w-full max-w-60"><StatChips /></div>
        <div className="lg:hidden"><Toggles /></div>
      </header>

      <div className={wide ? "flex min-h-0 flex-1 pb-[calc(4.25rem+env(safe-area-inset-bottom))] lg:pb-0" : "flex"}>
        <main className={`min-w-0 flex-1 ${map || wide ? "" : "mx-auto max-w-3xl px-4 pt-7 pb-28 lg:px-10 lg:pb-12"}`}>{children}</main>
        {!wide && <StatsPanel />}
      </div>

      <nav aria-label="Chính" className="fixed inset-x-0 bottom-0 z-20 border-t-2 border-line bg-card pb-[env(safe-area-inset-bottom)] lg:hidden">
        <ul className="flex">
          {nav.map(({ href, label, icon }) => (
            <li key={href} className="flex-1">
              <Link href={href} aria-current={active(href) ? "page" : undefined} className={`flex flex-col items-center gap-0.5 py-2.5 text-[13px] font-bold ${active(href) ? "text-brand-ink" : "text-muted"}`}>
                <Icon name={icon} size={26} /> {label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
