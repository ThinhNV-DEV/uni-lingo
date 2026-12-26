import { beforeEach, describe, expect, it, vi } from "vitest";

const store = vi.hoisted(() => {
  const data = new Map<string, string>();
  const fake = { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v), removeItem: (k: string) => void data.delete(k) };
  Object.assign(globalThis, { localStorage: fake, window: { localStorage: fake } });
  return data;
});

import { mergeProgress, sameProgress } from "@/lib/merge";
import { emptyProgress, useProgress, type Progress } from "@/lib/progress";
import { clearLocal, hasUnsaved, localProgress, syncProgress, useSync, type Remote } from "@/lib/sync";

const p = (over: Partial<Progress>): Progress => ({ ...emptyProgress, ...over });

describe("gộp tiến độ", () => {
  it("cộng XP cả hai máy học thêm, giữ điểm cao nhất và mọi thử thách", () => {
    const base = p({ xp: 100, days: { "2026-03-01": 100 }, lessons: { "1-1": 80 } });
    const local = p({ xp: 120, days: { "2026-03-01": 100, "2026-03-02": 20 }, lessons: { "1-1": 100 }, challenges: ["move"] });
    const cloud = p({ xp: 115, days: { "2026-03-01": 100, "2026-03-02": 15 }, lessons: { "1-1": 80, "1-2": 90 }, challenges: ["loop"] });
    expect(mergeProgress(base, local, cloud)).toMatchObject({
      xp: 135, days: { "2026-03-01": 100, "2026-03-02": 35 }, lessons: { "1-1": 100, "1-2": 90 }, challenges: ["loop", "move"],
    });
  });
  it("câu đã sửa đúng không quay lại, câu sai mới được thêm", () => {
    const m = mergeProgress(p({ mistakes: ["a", "b"] }), p({ mistakes: ["b", "c"] }), p({ mistakes: ["a", "b", "d"] }));
    expect(m.mistakes).toEqual(["b", "d", "c"]);
  });
  it("học lại từ đầu thì dữ liệu cũ của máy khác không sống lại", () => {
    const fresh = p({ xp: 5, resetAt: 9 });
    const old = p({ xp: 900, lessons: { "1-1": 100 } });
    expect(mergeProgress(old, old, fresh)).toEqual(fresh);
    expect(mergeProgress(old, fresh, old)).toEqual(fresh);
  });
  it("so sánh không kể thứ tự khóa", () => {
    expect(sameProgress(p({ days: { a: 1, b: 2 } }), p({ days: { b: 2, a: 1 } }))).toBe(true);
  });
});

describe("đồng bộ", () => {
  let row: Awaited<ReturnType<Remote["pull"]>>;
  const remote: Remote = {
    pull: async () => structuredClone(row),
    push: async (next, seen) => {
      if ((row?.writeId ?? null) !== seen) return false;
      row = structuredClone(next);
      return true;
    },
  };
  beforeEach(() => {
    row = null;
    store.clear();
    clearLocal();
  });

  it("khách tạo tài khoản: tiến độ được đưa lên, chạy lại không cộng lần nữa", async () => {
    useProgress.setState({ xp: 40, lessons: { "1-1": 90 } });
    await syncProgress(remote, "an");
    await syncProgress(remote, "an");
    expect(row?.data).toMatchObject({ xp: 40, lessons: { "1-1": 90 } });
    expect(hasUnsaved()).toBe(false);
  });
  it("khách đăng nhập tài khoản cũ: cộng vào, kể cả khi hai bên từng học lại từ đầu", async () => {
    row = { writeId: "w", data: p({ xp: 100, resetAt: 5, lessons: { "1-2": 70 } }) };
    useProgress.setState({ xp: 20, resetAt: 50, lessons: { "1-1": 90 } });
    await syncProgress(remote, "an");
    expect(row.data).toMatchObject({ xp: 120, resetAt: 5, lessons: { "1-1": 90, "1-2": 70 } });
  });
  it("mất mạng ngay sau khi ghi tới nơi thì không cộng XP hai lần", async () => {
    await syncProgress(remote, "an");
    useProgress.setState({ xp: 15 });
    const cut: Remote = { ...remote, push: async (...a) => { await remote.push(...a); throw new Error("mất mạng"); } };
    await expect(syncProgress(cut, "an")).rejects.toThrow();
    useProgress.setState({ xp: 25 });
    await syncProgress(remote, "an");
    expect(row?.data.xp).toBe(25);
  });
  it("máy khác ghi chen giữa thì đọc lại rồi gộp", async () => {
    await syncProgress(remote, "an");
    useProgress.setState({ xp: 10 });
    let first = true;
    await syncProgress({ ...remote, push: async (next, seen) => {
      if (first) { first = false; row = { writeId: "khac", data: p({ xp: 30 }) }; }
      return remote.push(next, seen);
    } }, "an");
    expect(row?.data.xp).toBe(40);
  });
  it("học thêm trong lúc đang ghi thì phần đó vẫn chờ lượt sau", async () => {
    useProgress.setState({ xp: 10 });
    await syncProgress({ ...remote, push: async (...a) => { useProgress.setState({ xp: 12 }); return remote.push(...a); } }, "an");
    expect(row?.data.xp).toBe(10);
    expect(hasUnsaved()).toBe(true);
    await syncProgress(remote, "an");
    expect(row?.data.xp).toBe(12);
  });
  it("tiến độ của người trước không lẫn vào tài khoản người sau", async () => {
    useProgress.setState({ xp: 500 });
    await syncProgress(remote, "an");
    row = null;
    await syncProgress(remote, "binh");
    expect(localProgress().xp).toBe(0);
    expect(useSync.getState().owner).toBe("binh");
  });
});
