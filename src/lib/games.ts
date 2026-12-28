import { create as createStore } from "zustand";
import { isDoc, toDoc, type SceneDoc } from "./scene-doc";

/** `type`: tên class lần biên dịch được gần nhất, để nhận ra khi người dùng đổi tên. */
export type ScriptFile = { id: number; code: string; type?: string };
export type Game = { id: string; name: string; files: ScriptFile[]; doc: SceneDoc; savedAt: number };
export type GameEntry = Pick<Game, "id" | "name" | "savedAt">;

const PREFIX = "unilingo-game-";

function read(key: string): Game | null {
  try {
    const g = JSON.parse(localStorage.getItem(key)!) as Game | null;
    const good = g && typeof g.name === "string" && isDoc(g.doc) && Array.isArray(g.files) && g.files.every((f) => Number.isInteger(f?.id) && typeof f.code === "string");
    return good ? g : null;
  } catch {
    return null;
  }
}
function list(): GameEntry[] {
  try {
    return Object.keys(localStorage).filter((k) => k.startsWith(PREFIX)).map(read).filter((g) => g !== null)
      .map(({ id, name, savedAt }) => ({ id, name, savedAt })).sort((a, b) => b.savedAt - a.savedAt);
  } catch {
    return [];
  }
}

/** Các game tự làm đang lưu trong trình duyệt, mới sửa đứng trước. */
export const useGames = createStore<{ games: GameEntry[] }>(() => ({ games: [] }));
export const refreshGames = () => useGames.setState({ games: list() });

export const loadGame = (id: string) => read(PREFIX + id);
/** Trả false khi trình duyệt không lưu được, ví dụ đã đầy. */
export function saveGame(game: Omit<Game, "savedAt">): boolean {
  try {
    localStorage.setItem(PREFIX + game.id, JSON.stringify({ ...game, savedAt: Date.now() }));
    return true;
  } catch {
    return false;
  }
}
export function deleteGame(id: string) {
  try { localStorage.removeItem(PREFIX + id); } catch { /* Không có gì để xóa */ }
  refreshGames();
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
