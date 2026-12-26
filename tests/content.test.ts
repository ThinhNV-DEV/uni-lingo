import { describe, expect, it } from "vitest";
import { allLessons, lessonState, nextLesson, units } from "@/content/course";
import { lessonContents } from "@/content/lessons";
import { shuffle } from "@/lib/shuffle";

const questions = Object.values(lessonContents).flatMap((l) => l.questions);

describe("nội dung", () => {
  it("có 8 chặng, 40 bài", () => {
    expect(units).toHaveLength(8);
    expect(allLessons).toHaveLength(40);
  });
  it("id câu hỏi không trùng", () => {
    expect(new Set(questions.map((q) => q.id)).size).toBe(questions.length);
  });
  it.each(questions.map((q) => [q.id, q] as const))("câu %s có đáp án hợp lệ", (_, q) => {
    if (q.type === "choice" || q.type === "blank") {
      expect(q.options).toContain(q.answer);
      expect(new Set(q.options).size).toBe(q.options.length);
    }
    if (q.type === "blank") expect(q.code.split("____")).toHaveLength(2);
    if (q.type === "bug") expect(q.answer).toBeLessThanOrEqual(q.code.split("\n").length);
    if (q.type === "order") expect(new Set(q.lines).size).toBe(q.lines.length);
  });
});

it("bài nối cặp không có hai vế phải giống nhau", () => {
  for (const q of questions) if (q.type === "match") expect(new Set(q.pairs.map((p) => p[1].trim())).size, q.id).toBe(q.pairs.length);
});

it("mở khóa lần lượt, boss luôn mở để thi vượt", () => {
  expect(lessonState("1-1", {})).toBe("open");
  expect(lessonState("1-2", {})).toBe("locked");
  expect(lessonState("3-5", {})).toBe("open");
  expect(lessonState("1-2", { "1-1": 90 })).toBe("open");
  expect(lessonState("2-1", { "1-5": 90 })).toBe("open");
});

it("gợi ý bài tiếp theo", () => {
  expect(nextLesson({})?.id).toBe("1-1");
  expect(nextLesson({ "1-1": 80 })?.id).toBe("1-2");
  expect(nextLesson({ "3-5": 80 })?.id).toBe("4-1");
  expect(nextLesson({ "8-5": 80 })?.id).toBe("1-1");
  expect(nextLesson(Object.fromEntries(allLessons.map((l) => [l.id, 80])))).toBeUndefined();
});

it("xáo trộn ổn định, đủ phần tử và luôn khác thứ tự gốc", () => {
  for (let i = 0; i < 50; i++) {
    const s = shuffle([1, 2, 3, 4], `s${i}`);
    expect(shuffle([1, 2, 3, 4], `s${i}`)).toEqual(s);
    expect([...s].sort()).toEqual([1, 2, 3, 4]);
    expect(s).not.toEqual([1, 2, 3, 4]);
  }
});
