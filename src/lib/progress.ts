import { create } from "zustand";
import { persist } from "zustand/middleware";
import { STORAGE_KEY } from "./storage-key";

export const MAX_HEARTS = 5;
export const HEART_REGEN_MS = 30 * 60 * 1000;
export const DAILY_GOAL = 50;

export type Progress = {
  xp: number;
  /** XP theo ngày địa phương, khóa dạng YYYY-MM-DD. */
  days: Record<string, number>;
  hearts: number;
  /** Mốc bắt đầu đếm hồi tim, null khi tim đầy. */
  heartsSince: number | null;
  /** Điểm cao nhất (0–100) theo id bài. */
  lessons: Record<string, number>;
  challenges: string[];
  mistakes: string[];
  /** Lần cuối bấm "học lại từ đầu", để máy khác không gộp dữ liệu cũ trở lại. */
  resetAt: number;
};

export const emptyProgress: Progress = {
  xp: 0, days: {}, hearts: MAX_HEARTS, heartsSince: null, lessons: {}, challenges: [], mistakes: [], resetAt: 0,
};

export function dayKey(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function daysAgo(now: Date, n: number): Date {
  return new Date(now.getFullYear(), now.getMonth(), now.getDate() - n, 12);
}

/** Số ngày học liên tiếp. Hôm nay chưa học thì chuỗi tính đến hôm qua vẫn còn. */
export function streakOf(days: Record<string, number>, now: Date): number {
  let offset = days[dayKey(now)] ? 0 : 1;
  let streak = 0;
  while (days[dayKey(daysAgo(now, offset))]) {
    streak++;
    offset++;
  }
  return streak;
}

/** Bảy ngày trong tuần hiện tại, bắt đầu từ thứ Hai. */
export function weekOf(now: Date): { key: string; label: string; isToday: boolean }[] {
  const mondayOffset = (now.getDay() + 6) % 7;
  return ["T2", "T3", "T4", "T5", "T6", "T7", "CN"].map((label, i) => ({
    key: dayKey(daysAgo(now, mondayOffset - i)),
    label,
    isToday: i === mondayOffset,
  }));
}

export function regenHearts(p: Progress, now: number): Pick<Progress, "hearts" | "heartsSince"> {
  if (p.hearts >= MAX_HEARTS || p.heartsSince === null) return { hearts: p.hearts, heartsSince: p.heartsSince };
  const gained = Math.max(0, Math.floor((now - p.heartsSince) / HEART_REGEN_MS));
  const hearts = Math.min(MAX_HEARTS, p.hearts + gained);
  return { hearts, heartsSince: hearts === MAX_HEARTS ? null : p.heartsSince + gained * HEART_REGEN_MS };
}

export function loseHeart(p: Progress, now: number): Pick<Progress, "hearts" | "heartsSince"> {
  const current = regenHearts(p, now);
  return { hearts: Math.max(0, current.hearts - 1), heartsSince: current.heartsSince ?? now };
}

export function addXp(p: Progress, amount: number, now: Date): Pick<Progress, "xp" | "days"> {
  const key = dayKey(now);
  return { xp: p.xp + amount, days: { ...p.days, [key]: (p.days[key] ?? 0) + amount } };
}

/** XP khi xong bài: bài mới được nhiều hơn làm lại. */
export function lessonXp(score: number, firstTime: boolean): number {
  return (firstTime ? 15 : 5) + (score === 100 ? 5 : 0);
}

type Settings = { theme: "light" | "dark"; sound: boolean };
type Actions = {
  answerWrong: (questionId: string, costsHeart: boolean) => void;
  resolveMistake: (questionId: string) => void;
  completeLesson: (lessonId: string, score: number) => number;
  completePractice: () => number;
  completeChallenge: (id: string) => number;
  setTheme: (theme: Settings["theme"]) => void;
  setSound: (sound: boolean) => void;
  reset: () => void;
};

export const useProgress = create<Progress & Settings & Actions>()(
  persist(
    (set, get) => ({
      ...emptyProgress,
      theme: "light",
      sound: true,
      answerWrong: (id, costsHeart) =>
        set((s) => ({
          mistakes: s.mistakes.includes(id) ? s.mistakes : [...s.mistakes, id],
          ...(costsHeart ? loseHeart(s, Date.now()) : {}),
        })),
      resolveMistake: (id) => set((s) => ({ mistakes: s.mistakes.filter((m) => m !== id) })),
      completeLesson: (id, score) => {
        const best = get().lessons[id];
        const xp = lessonXp(score, best === undefined);
        set((s) => ({ ...addXp(s, xp, new Date()), lessons: { ...s.lessons, [id]: Math.max(best ?? 0, score) } }));
        return xp;
      },
      completePractice: () => {
        const xp = 10;
        set((s) => {
          const current = regenHearts(s, Date.now());
          const hearts = Math.min(MAX_HEARTS, current.hearts + 1);
          return { ...addXp(s, xp, new Date()), hearts, heartsSince: hearts === MAX_HEARTS ? null : current.heartsSince };
        });
        return xp;
      },
      completeChallenge: (id) => {
        if (get().challenges.includes(id)) return 0;
        const xp = 20;
        set((s) => ({ ...addXp(s, xp, new Date()), challenges: [...s.challenges, id] }));
        return xp;
      },
      setTheme: (theme) => {
        document.documentElement.dataset.theme = theme;
        set({ theme });
      },
      setSound: (sound) => set({ sound }),
      reset: () => set({ ...emptyProgress, resetAt: Date.now() }),
    }),
    { name: STORAGE_KEY, version: 1 },
  ),
);
