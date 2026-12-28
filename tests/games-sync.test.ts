import { beforeEach, describe, expect, it, vi } from "vitest";

vi.hoisted(() => {
  // Object.keys(localStorage) phải ra các khóa đang lưu như trong trình duyệt
  const hide = (value: unknown) => ({ value, enumerable: false });
  const make = () => Object.create(null, {
    getItem: hide(function (this: Record<string, string>, k: string) { return this[k] ?? null; }),
    setItem: hide(function (this: Record<string, string>, k: string, v: string) { this[k] = v; }),
    removeItem: hide(function (this: Record<string, string>, k: string) { delete this[k]; }),
  });
  Object.assign(globalThis, { localStorage: make(), makeStorage: make });
});

import { clearGames, deleteGame, duplicateGame, loadGame, newGame, readSync, refreshGames, saveGame, useGames, type Game } from "@/lib/games";
import { hasUnsavedGames, syncGames, type GamesRemote } from "@/lib/games-sync";

let rows: Map<string, { game: Game; writeId: string }>;
let puts = 0;
const remote: GamesRemote = {
  list: async () => [...rows].map(([id, r]) => ({ id, writeId: r.writeId })),
  get: async (id) => structuredClone(rows.get(id) ?? null),
  put: async (game, writeId, seen) => {
    if ((rows.get(game.id)?.writeId ?? null) !== seen) return false;
    puts++;
    rows.set(game.id, structuredClone({ game, writeId }));
    return true;
  },
  remove: async (id, seen) => rows.get(id)?.writeId === seen && rows.delete(id),
};
const machines: Record<string, Storage> = {};
/** Chuyển sang dùng một máy khác. */
const on = (name: string) => {
  machines[name] ??= (globalThis as unknown as { makeStorage: () => Storage }).makeStorage();
  globalThis.localStorage = machines[name];
  refreshGames();
};
let clock = 1000;
const make = (name: string) => { const g = { ...newGame(), name }; saveGame(g); refreshGames(); return g.id; };
const rename = (id: string, name: string) => saveGame({ ...loadGame(id)!, name });
const names = () => { refreshGames(); return useGames.getState().games.map((g) => g.name).sort(); };
const sync = (user = "an") => syncGames(remote, user);

beforeEach(() => {
  rows = new Map();
  puts = 0;
  for (const k of Object.keys(machines)) delete machines[k];
  vi.spyOn(Date, "now").mockImplementation(() => ++clock);
  on("A");
});

describe("đồng bộ game", () => {
  it("game của khách theo lên tài khoản và sang máy khác, chạy lại không ghi thêm", async () => {
    const id = make("Bắn hộp");
    expect(hasUnsavedGames()).toBe(true);
    await sync();
    await sync();
    expect(puts).toBe(1);
    expect(hasUnsavedGames()).toBe(false);
    on("B");
    await sync();
    expect(loadGame(id)?.name).toBe("Bắn hộp");
    rename(id, "Bắn bóng");
    await sync();
    on("A");
    const before = useGames.getState().outside[id] ?? 0;
    await sync();
    expect(names()).toEqual(["Bắn bóng"]);
    expect(useGames.getState().outside[id]).toBe(before + 1); // Editor đang mở biết để nạp lại
  });
  it("xóa ở máy này thì máy kia cũng mất, không sống lại", async () => {
    const id = make("X");
    await sync();
    on("B"); await sync();
    deleteGame(id); await sync();
    expect(rows.size).toBe(0);
    on("A"); await sync();
    expect(names()).toEqual([]);
    expect(rows.size).toBe(0);
    expect(readSync().synced).toEqual({});
  });
  it("hai máy cùng sửa: giữ cả hai bản, mọi máy thấy như nhau, không sinh thêm bản sao", async () => {
    const id = make("X");
    await sync();
    on("B"); await sync();
    rename(id, "Sửa ở B"); await sync();
    on("A"); rename(id, "Sửa ở A");
    await sync(); await sync();
    expect(loadGame(id)?.name).toBe("Sửa ở A");
    expect(names()).toEqual(["Sửa ở A", "Sửa ở B (bản máy khác)"]);
    on("B"); await sync();
    expect(names()).toEqual(["Sửa ở A", "Sửa ở B (bản máy khác)"]);
    expect(rows.size).toBe(2);
  });
  it("một máy xóa, máy kia vừa sửa: giữ bản vừa sửa", async () => {
    const id = make("X");
    await sync();
    on("B"); await sync();
    on("A"); rename(id, "Mới"); await sync();
    on("B"); deleteGame(id); await sync();
    expect(names()).toEqual(["Mới"]);
    deleteGame(id); await sync();
    on("A"); rename(id, "Mới hơn"); await sync();
    expect([...rows.values()].map((r) => r.game.name)).toEqual(["Mới hơn"]);
  });
  it("mất mạng ngay sau khi ghi tới nơi thì không sinh bản sao", async () => {
    const id = make("X");
    const cut = { ...remote, put: async (...a: Parameters<GamesRemote["put"]>) => { await remote.put(...a); throw new Error("mất mạng"); } };
    await expect(syncGames(cut, "an")).rejects.toThrow();
    rename(id, "Y");
    await expect(syncGames(cut, "an")).rejects.toThrow();
    deleteGame(id);
    await sync();
    expect(names()).toEqual([]);
    expect(rows.size).toBe(0);
  });
  it("sửa tiếp trong lúc đang gửi hoặc đang tải thì không mất", async () => {
    const id = make("X");
    await syncGames({ ...remote, put: async (...a) => { rename(id, "Sửa thêm"); return remote.put(...a); } }, "an");
    expect(hasUnsavedGames()).toBe(true);
    await sync();
    on("B"); await sync();
    on("A"); rename(id, "Từ A"); await sync();
    on("B");
    await syncGames({ ...remote, get: async (g) => { if (loadGame(id)?.name === "Sửa thêm") rename(id, "Từ B"); return remote.get(g); } }, "an");
    expect(names()).toEqual(["Từ A (bản máy khác)", "Từ B"]);
  });
  it("một game bị từ chối không chặn game khác", async () => {
    make("Quá lớn"); make("Vừa");
    await expect(syncGames({ ...remote, put: async (g, ...a) => { if (g.name === "Quá lớn") throw Object.assign(new Error("lớn"), { code: "23514" }); return remote.put(g, ...a); } }, "an")).rejects.toThrow("lớn");
    expect([...rows.values()].map((r) => r.game.name)).toEqual(["Vừa"]);
    expect(names()).toEqual(["Quá lớn", "Vừa"]);
  });
  it("game của người trước không lẫn vào tài khoản người sau", async () => {
    make("Của An"); await sync();
    const an = rows; rows = new Map();
    await sync("binh");
    expect(names()).toEqual([]);
    expect(rows.size).toBe(0);
    expect(an.size).toBe(1);
  });
  it("đăng xuất chỉ xóa ở máy này; đăng nhập lại thì có đủ", async () => {
    const id = make("X"); await sync();
    duplicateGame(id); await sync();
    clearGames();
    expect(names()).toEqual([]);
    await sync();
    expect(names()).toEqual(["X", "X (2)"]);
  });
  it("game biến mất mà không phải do bấm xóa thì tải lại", async () => {
    const id = make("X"); await sync();
    localStorage.removeItem(`unilingo-game-${id}`);
    await sync();
    expect(names()).toEqual(["X"]);
  });
});
