import type { Question } from "@/content/schema";

export type Answer = string | number | string[] | null;

export function isComplete(q: Question, a: Answer): boolean {
  return q.type === "order" ? Array.isArray(a) && a.length === q.lines.length : a !== null;
}

export function isCorrect(q: Question, a: Answer): boolean {
  switch (q.type) {
    case "choice":
    case "blank":
    case "bug":
      return a === q.answer;
    case "order":
      return Array.isArray(a) && a.length === q.lines.length && a.every((line, i) => line === q.lines[i]);
    case "match":
      return a === "matched"; // Bài nối cặp chỉ xong khi mọi cặp đã đúng
  }
}

/** Đáp án để hiện khi trả lời sai. */
export function solutionOf(q: Question): string {
  switch (q.type) {
    case "choice":
    case "blank":
      return q.answer;
    case "bug":
      return `Dòng ${q.answer}`;
    case "order":
      return q.lines.map((l, i) => `${i + 1}. ${l}`).join("  ");
    case "match":
      return q.pairs.map((p) => p.join(": ")).join("  ");
  }
}
