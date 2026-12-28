import { create as createStore } from "zustand";
import { isDoc, toDoc, type SceneDoc } from "./scene-doc";

/** `type`: tên class lần biên dịch được gần nhất, để nhận ra khi người dùng đổi tên. */
export type ScriptFile = { id: number; code: string; type?: string };
export type Game = { id: string; name: string; files: ScriptFile[]; doc: SceneDoc; savedAt: number };
export type GameEntry = Pick<Game, "id" | "name" | "savedAt">;

const PREFIX = "unilingo-game-";
const SYNC = "unilingo-games-sync";

const isGame = (g: Game | null) => !!g && typeof g.name === "string" && Number.isFinite(g.savedAt) && isDoc(g.doc)
  && Array.isArray(g.files) && g.files.every((f) => Number.isInteger(f?.id) && typeof f.code === "string");
/** Nhận dữ liệu từ ngoài vào, null khi hỏng. */
export const asGame = (value: unknown, id: string): Game | null => (isGame(value as Game | null) ? { ...(value as Game), id } : null);

function read(key: string): Game | null {
  try {
    return asGame(JSON.parse(localStorage.getItem(key)!), key.slice(PREFIX.length));
  } catch {
    return null;
  }
}
const keys = () => { try { return Object.keys(localStorage).filter((k) => k.startsWith(PREFIX)); } catch { return []; } };
const list = (): GameEntry[] => keys().map(read).filter((g) => g !== null)
  .map(({ id, name, savedAt }) => ({ id, name, savedAt })).sort((a, b) => b.savedAt - a.savedAt);

type Games = {
  /** Các game tự làm đang lưu trong trình duyệt, mới sửa đứng trước. */
  games: GameEntry[];
  /** Tăng khi người dùng sửa hoặc xóa game ở tab này. */
  edits: number;
  /** Số lần mỗi game bị thay từ bên ngoài: máy khác hoặc tab khác. */
  outside: Record<string, number>;
};
export const useGames = createStore<Games>(() => ({ games: [], edits: 0, outside: {} }));
export const refreshGames = () => useGames.setState({ games: list() });
const touched = () => useGames.setState((s) => ({ edits: s.edits + 1 }));
export const bumpGame = (id: string) => useGames.setState((s) => ({ outside: { ...s.outside, [id]: (s.outside[id] ?? 0) + 1 } }));

export const loadGame = (id: string) => read(PREFIX + id);
/** Trả false khi trình duyệt không lưu được, ví dụ đã đầy. */
export function putGame(game: Game): boolean {
  try {
    localStorage.setItem(PREFIX + game.id, JSON.stringify(game));
    return true;
  } catch {
    return false;
  }
}
export function saveGame(game: Omit<Game, "savedAt">): boolean {
  const kept = putGame({ ...game, savedAt: Date.now() });
  if (kept) touched();
  return kept;
}
export function deleteGame(id: string) {
  // Nhớ là đã xóa để lần đồng bộ sau xóa cả trên tài khoản
  if (readSync().synced[id]) patchSync(id, (m) => ({ savedAt: 0, ...m, gone: true }));
  clearGames([id]);
  touched();
}
export function duplicateGame(id: string): boolean {
  const game = loadGame(id);
  if (!game) return false;
  const names = new Set(list().map((g) => g.name));
  let n = 2;
  while (names.has(`${game.name} (${n})`)) n++;
  const kept = saveGame({ ...game, id: crypto.randomUUID(), name: `${game.name} (${n})` });
  refreshGames();
  return kept;
}
/** Xóa khỏi trình duyệt này, không đụng tới bản trên tài khoản. Không có `ids` thì xóa hết. */
export function clearGames(ids?: string[]) {
  try { for (const key of ids?.map((id) => PREFIX + id) ?? [...keys(), SYNC]) localStorage.removeItem(key); } catch { /* Không có gì để xóa */ }
  refreshGames();
}

/** Theo dõi các tab khác cùng sửa game. Trả về hàm dọn dẹp. */
export function watchOtherTabs(): () => void {
  const timers = new Map<string, number>();
  const onStorage = (e: StorageEvent) => {
    if (!e.key?.startsWith(PREFIX)) return;
    const id = e.key.slice(PREFIX.length);
    window.clearTimeout(timers.get(id));
    timers.set(id, window.setTimeout(() => { refreshGames(); bumpGame(id); }, 400));
  };
  window.addEventListener("storage", onStorage);
  return () => { window.removeEventListener("storage", onStorage); timers.forEach((t) => window.clearTimeout(t)); };
}

// ---- Dấu vết đồng bộ với tài khoản, thuật toán nằm ở games-sync.ts ----

type Mark = { writeId?: string; savedAt: number };
/** Bản máy này và tài khoản cùng có. `pending`: lần ghi chưa rõ kết quả. `gone`: người dùng đã xóa ở máy này. */
type Synced = Mark & { pending?: Mark; gone?: boolean };
type SyncFile = { owner: string | null; synced: Record<string, Synced> };

export function readSync(): SyncFile {
  try {
    const s = JSON.parse(localStorage.getItem(SYNC)!) as SyncFile | null;
    if (s?.synced) return s;
  } catch { /* Chưa đồng bộ lần nào */ }
  return { owner: null, synced: {} };
}
export function writeSync(s: SyncFile) {
  try { localStorage.setItem(SYNC, JSON.stringify(s)); } catch { /* Lần sau sẽ so lại từ đầu */ }
}
export function patchSync(id: string, change: (old: Synced | undefined) => Synced | undefined) {
  const s = readSync();
  const next = change(s.synced[id]);
  if (next) s.synced[id] = next;
  else delete s.synced[id];
  writeSync(s);
}

export function newGame(): Omit<Game, "savedAt"> {
  const names = new Set(list().map((g) => g.name));
  let n = names.size + 1;
  while (names.has(`Game ${n}`)) n++;
  return {
    id: crypto.randomUUID(), name: `Game ${n}`, files: [],
    doc: toDoc([
      { name: "Main Camera", shape: "camera", tag: "MainCamera", position: [0, 5.5, -10], rotation: [23, 0, 0] },
      { name: "Directional Light", shape: "light", position: [0, 3, 0], rotation: [50, 330, 0] },
      { name: "Ground", shape: "plane", tag: "Ground", position: [0, 0, 0], scale: [2, 1, 2], color: "#8fd3b6", components: ["MeshRenderer", "MeshCollider"] },
    ]),
  };
}

export const classNameOf = (code: string) => /\bclass\s+([A-Za-z_]\w*)/.exec(code)?.[1];
export const scriptTemplate = (name: string) => `using UnityEngine;
using UnityEngine.InputSystem;

public class ${name} : MonoBehaviour
{
    // Chạy một lần khi game bắt đầu
    void Start()
    {

    }

    // Chạy mỗi khung hình
    void Update()
    {

    }
}
`;

const KEYS: [RegExp, string, string][] = [
  ...[..."QWEASDFR"].map((c): [RegExp, string, string] => [new RegExp(`\\b${c.toLowerCase()}Key\\b`), `Key${c}`, c]),
  [/\bleftArrowKey\b/, "ArrowLeft", "←"], [/\bupArrowKey\b/, "ArrowUp", "↑"], [/\bdownArrowKey\b/, "ArrowDown", "↓"], [/\brightArrowKey\b/, "ArrowRight", "→"],
  [/\bleftShiftKey\b/, "ShiftLeft", "Shift"], [/\benterKey\b/, "Enter", "Enter"], [/\bspaceKey\b/, "Space", "Space"],
];
/** Phím mà code có đọc, để hiện nút bấm trên điện thoại. */
export const keysIn = (code: string) => KEYS.filter(([pattern]) => pattern.test(code)).map(([, id, label]) => ({ id, label }));
