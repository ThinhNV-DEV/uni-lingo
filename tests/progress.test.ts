import { describe, expect, it } from "vitest";
import { addXp, dayKey, emptyProgress, HEART_REGEN_MS, loseHeart, regenHearts, streakOf, weekOf } from "@/lib/progress";

const day = (d: number) => new Date(2026, 2, d, 9);

describe("streak", () => {
  it("đếm ngày liên tiếp, giữ chuỗi khi hôm nay chưa học", () => {
    const days = { [dayKey(day(3))]: 10, [dayKey(day(4))]: 10, [dayKey(day(5))]: 10 };
    expect(streakOf(days, day(5))).toBe(3);
    expect(streakOf(days, day(6))).toBe(3);
    expect(streakOf(days, day(7))).toBe(0);
    expect(streakOf({}, day(7))).toBe(0);
  });
  it("qua được ranh giới tháng", () => {
    expect(streakOf({ "2026-02-28": 5, "2026-03-01": 5 }, day(1))).toBe(2);
  });
  it("tuần bắt đầu thứ Hai, kể cả khi hôm nay là Chủ nhật", () => {
    const week = weekOf(new Date(2026, 2, 8));
    expect(week[0].key).toBe("2026-03-02");
    expect(week[6]).toMatchObject({ key: "2026-03-08", label: "CN", isToday: true });
  });
});

describe("tim", () => {
  it("mất tim rồi hồi theo thời gian, giữ phần thời gian lẻ", () => {
    const p = { ...emptyProgress, ...loseHeart(emptyProgress, 1000) };
    expect(p).toMatchObject({ hearts: 4, heartsSince: 1000 });
    const q = { ...p, ...loseHeart(p, 2000) };
    expect(q).toMatchObject({ hearts: 3, heartsSince: 1000 });
    expect(regenHearts(q, 1000 + HEART_REGEN_MS * 1.5)).toEqual({ hearts: 4, heartsSince: 1000 + HEART_REGEN_MS });
    expect(regenHearts(q, 1000 + HEART_REGEN_MS * 9)).toEqual({ hearts: 5, heartsSince: null });
  });
  it("không xuống dưới 0", () => {
    expect(loseHeart({ ...emptyProgress, hearts: 0, heartsSince: 5 }, 6).hearts).toBe(0);
  });
});

it("cộng dồn XP trong ngày", () => {
  const p = { ...emptyProgress, ...addXp(emptyProgress, 15, day(2)) };
  expect(addXp(p, 5, day(2))).toEqual({ xp: 20, days: { "2026-03-02": 20 } });
});
