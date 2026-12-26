import { beforeAll, describe, expect, it } from "vitest";
import { challenges, judge } from "@/content/challenges";
import { lessonContents } from "@/content/lessons";
import type { Diagnostic } from "@/lib/csharp";
import { loadRunner, type Runner } from "./runner";

let runner: Runner;
beforeAll(async () => {
  runner = await loadRunner();
}, 60_000);

const errors = (code: string): Diagnostic[] => JSON.parse(runner.Compile(code)).diagnostics.filter((d: Diagnostic) => d.severity === "error");
// Lỗi do trình phân tích cú pháp. Lỗi thiếu kiểu hay tên biến là bình thường với đoạn trích.
const SYNTAX = /^CS(1001|1002|1003|1022|1026|1039|1010|1056|1513|1514|1519|1525|1528|1585|1597|8124|8803)$/;

/** Đoạn trích có thể là cả file, thành viên của class, hoặc vài câu lệnh. Đúng một cách là được. */
function syntaxErrors(code: string) {
  const attempts = [code, `class W {\n${code}\n}`, `class W { System.Collections.IEnumerator M() {\n${code}\n} }`].map((c) => errors(c).filter((d) => SYNTAX.test(d.id)));
  return attempts.sort((a, b) => a.length - b.length)[0].map((d) => `${d.id} dòng ${d.line}: ${d.message}`);
}

describe("code trong bài học viết đúng cú pháp", () => {
  it.each(Object.values(lessonContents).map((l) => [l.id, l] as const))("bài %s", (_, lesson) => {
    const snippets = [
      ...lesson.intro.map((c, i) => [`thẻ ${i + 1}`, c.code] as const),
      ...lesson.questions.map((q) => {
        if (q.type === "blank") return [q.id, q.code.replace("____", q.answer)] as const;
        if (q.type === "order") return [q.id, q.mono && lesson.id !== "3-1" ? q.lines.join("\n") : undefined] as const;
        return [q.id, q.type === "bug" ? undefined : q.code] as const;
      }),
    ];
    for (const [name, code] of snippets) if (code) expect(syntaxErrors(code), name).toEqual([]);
  });
});

const solutions: Record<string, [from: string, to: string]> = {
  loop: ["// Viết vòng lặp ở đây", "for (int i = 1; i <= 5; i++) total += i;"],
  move: ["0.5f", "4f"],
  keyboard: ["// Viết thêm cho phím A ở đây", "if (Keyboard.current.aKey.isPressed) transform.Translate(Vector3.left * speed * Time.deltaTime);"],
  jump: ["// Viết lệnh nhảy ở đây", "rb.AddForce(Vector3.up * jumpForce, ForceMode.Impulse);"],
  climb: ["jumpForce = 3f", "jumpForce = 7f"],
  score: ["// Cộng điểm và in ra Console ở đây", 'score += 10; Debug.Log($"Điểm: {score}");'],
  patrol: ["// Đi hết đường bên phải thì làm gì?", "else state = State.Left;"],
  chase: ["// Tiến về phía mục tiêu", "transform.position = Vector3.MoveTowards(transform.position, target.position, speed * Time.deltaTime);"],
};

/** Chơi hộ: giữ D và nhấp nhả Space trong 8 giây, sau đó giữ A. */
function playThrough(code: string, c: (typeof challenges)[number]) {
  expect(errors(code)).toEqual([]);
  let status = judge(c.goal, JSON.parse(runner.Load(JSON.stringify({ objects: c.scene }))));
  for (let f = 0; f < 60 * 14 && status === "playing"; f++) {
    const keys = [f < 60 * 8 ? "KeyD" : "KeyA", f % 12 < 6 ? "Space" : ""].filter((k) => c.keys.includes(k));
    const snapshot = JSON.parse(runner.Step(1 / 60, keys.join(",")));
    expect(snapshot.error).toBeUndefined();
    status = judge(c.goal, snapshot);
  }
  return status;
}

describe("thử thách", () => {
  it.each(challenges.map((c) => [c.id, c] as const))("%s: code gốc chưa thắng, lời giải thì thắng", (id, c) => {
    const [from, to] = solutions[id];
    expect(c.code).toContain(from);
    expect(playThrough(c.code, c)).not.toBe("won");
    expect(playThrough(c.code.replace(from, to), c)).toBe("won");
  });
});
