import { expect, it } from "vitest";
import type { Question } from "@/content/schema";
import { isComplete, isCorrect } from "@/lib/check";

const base = { id: "q", prompt: "p", explain: "e" };
it("chấm bài sắp xếp theo đúng thứ tự", () => {
  const q: Question = { ...base, type: "order", lines: ["a", "b", "c"] };
  expect(isComplete(q, ["a", "b"])).toBe(false);
  expect(isCorrect(q, ["a", "c", "b"])).toBe(false);
  expect(isCorrect(q, ["a", "b", "c"])).toBe(true);
});
it("chấm bài chọn và bài tìm lỗi", () => {
  expect(isCorrect({ ...base, type: "choice", options: ["a", "b"], answer: "a" }, "b")).toBe(false);
  expect(isCorrect({ ...base, type: "bug", code: "x\ny", answer: 2 }, 2)).toBe(true);
  expect(isComplete({ ...base, type: "bug", code: "x\ny", answer: 2 }, null)).toBe(false);
});
it("bài sắp xếp không phân biệt hai dấu ngoặc chỉ khác thụt lề", () => {
  const q: Question = { ...base, type: "order", lines: ["while (true)", "{", "    if (x)", "    {"] };
  expect(isCorrect(q, ["while (true)", "    {", "    if (x)", "{"])).toBe(true);
  expect(isCorrect(q, ["    if (x)", "{", "while (true)", "    {"])).toBe(false);
});
