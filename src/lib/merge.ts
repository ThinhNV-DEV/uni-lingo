import { emptyProgress, type Progress } from "./progress";

const FIELDS = Object.keys(emptyProgress) as (keyof Progress)[];

/** Chỉ lấy phần tiến độ, bỏ cài đặt và hàm; thiếu trường nào thì điền giá trị trống. */
export function pickProgress(source: Partial<Progress>): Progress {
  return Object.fromEntries(FIELDS.map((k) => [k, source[k] ?? emptyProgress[k]])) as Progress;
}

/** Postgres đổi thứ tự khóa trong jsonb nên phải so sánh không kể thứ tự. */
export function sameProgress(a: Progress, b: Progress): boolean {
  const text = (p: Progress) =>
    JSON.stringify(p, (_, v) => (v && typeof v === "object" && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([x], [y]) => (x < y ? -1 : 1))) : v));
  return text(a) === text(b);
}

/**
 * Gộp phần học thêm trên máy này (local so với base) vào bản trên mạng (cloud).
 * base là bản mạng mà máy này thấy lần cuối.
 */
export function mergeProgress(base: Progress, local: Progress, cloud: Progress): Progress {
  // Một bên đã "học lại từ đầu" sau bên kia: bên mới hơn thắng, đừng gộp dữ liệu cũ trở lại
  if (local.resetAt !== cloud.resetAt) return local.resetAt > cloud.resetAt ? local : cloud;

  const gain = (now = 0, before = 0) => Math.max(0, now - before);
  const days = { ...cloud.days };
  for (const [day, xp] of Object.entries(local.days)) days[day] = (days[day] ?? 0) + gain(xp, base.days[day]);

  const lessons = { ...cloud.lessons };
  for (const [id, score] of Object.entries(local.lessons)) lessons[id] = Math.max(lessons[id] ?? 0, score);

  const fixed = base.mistakes.filter((id) => !local.mistakes.includes(id));
  const added = local.mistakes.filter((id) => !base.mistakes.includes(id));
  const heartsChanged = local.hearts !== base.hearts || local.heartsSince !== base.heartsSince;
  const hearts = heartsChanged ? local : cloud;

  return {
    xp: cloud.xp + gain(local.xp, base.xp),
    days,
    lessons,
    hearts: hearts.hearts,
    heartsSince: hearts.heartsSince,
    challenges: [...new Set([...cloud.challenges, ...local.challenges])],
    mistakes: [...new Set([...cloud.mistakes, ...added])].filter((id) => !fixed.includes(id)),
    resetAt: cloud.resetAt,
  };
}
