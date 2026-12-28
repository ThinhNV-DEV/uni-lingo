import { clearGames, bumpGame, loadGame, patchSync, putGame, readSync, refreshGames, useGames, writeSync, type Game } from "./games";

export type GamesRemote = {
  list: () => Promise<{ id: string; writeId: string }[]>;
  get: (id: string) => Promise<{ game: Game; writeId: string } | null>;
  /** Ghi nếu bản trên mạng vẫn là `seen` (null: chưa có). Trả false khi máy khác đã ghi trước. */
  put: (game: Game, writeId: string, seen: string | null) => Promise<boolean>;
  /** Xóa nếu bản trên mạng vẫn là `seen`. */
  remove: (id: string, seen: string) => Promise<boolean>;
};

export function hasUnsavedGames(): boolean {
  refreshGames();
  const { synced } = readSync();
  return useGames.getState().games.some((g) => g.savedAt !== synced[g.id]?.savedAt);
}

const sameGame = (a: Game, b: Game) => JSON.stringify([a.name, a.files, a.doc]) === JSON.stringify([b.name, b.files, b.doc]);
const refused = (message: string) => Object.assign(new Error(message), { code: "local" });
function keep(game: Game) {
  if (!putGame(game)) throw refused("Trình duyệt đã đầy");
}

/** Đưa một game về cùng bản với tài khoản. Trả false khi có thay đổi chen ngang, cần làm lại. */
async function syncOne(remote: GamesRemote, id: string, cloudId: string | null): Promise<boolean> {
  let meta = readSync().synced[id];
  if (meta?.pending && meta.pending.writeId === cloudId) {
    const { pending } = meta; // Lần ghi trước thật ra đã tới nơi
    patchSync(id, (m) => ({ gone: m?.gone, ...pending }));
    meta = readSync().synced[id];
  }
  const local = loadGame(id);
  const dirty = local !== null && local.savedAt !== meta?.savedAt;

  if (cloudId === null) {
    if (!dirty) {
      // Máy khác đã xóa, hoặc game bị xóa trước khi kịp đưa lên
      if (local) { clearGames([id]); bumpGame(id); }
      patchSync(id, () => undefined);
      return true;
    }
  } else if (cloudId !== meta?.writeId) {
    const cloud = await remote.get(id);
    if (cloud?.writeId !== cloudId || loadGame(id)?.savedAt !== local?.savedAt) return false;
    if (!dirty) {
      keep(cloud.game);
      patchSync(id, () => ({ writeId: cloudId, savedAt: cloud.game.savedAt }));
      bumpGame(id);
      return true;
    }
    if (sameGame(local, cloud.game)) {
      patchSync(id, () => ({ writeId: cloudId, savedAt: local.savedAt }));
      return true;
    }
    // Hai máy cùng sửa: giữ cả hai. Bản đang mở ở đây giữ nguyên id để không làm gián đoạn người dùng
    keep({ ...cloud.game, id: crypto.randomUUID(), name: `${cloud.game.name} (bản máy khác)` });
    patchSync(id, () => ({ writeId: cloudId, savedAt: cloud.game.savedAt === local.savedAt ? 0 : cloud.game.savedAt }));
  } else if (meta.gone) {
    if (!(await remote.remove(id, cloudId))) return false;
    patchSync(id, () => undefined);
    return true;
  } else if (!local) {
    // Mất ở máy này mà không phải do người dùng xóa: tải lại
    patchSync(id, () => undefined);
    return false;
  }

  if (!dirty) return true;
  const pending = { writeId: crypto.randomUUID(), savedAt: local.savedAt };
  patchSync(id, (m) => ({ gone: m?.gone, writeId: cloudId ?? undefined, savedAt: m?.savedAt ?? 0, pending }));
  if (!(await remote.put(local, pending.writeId, cloudId))) return false;
  patchSync(id, (m) => ({ gone: m?.gone, ...pending }));
  return true;
}

export async function syncGames(remote: GamesRemote, userId: string): Promise<void> {
  const rows = new Map((await remote.list()).map((r) => [r.id, r.writeId]));
  const { owner } = readSync();
  // Game còn lại của người khác, không được trộn vào tài khoản này
  if (owner !== null && owner !== userId) clearGames();
  if (owner !== userId) writeSync({ owner: userId, synced: {} });

  let problem: unknown;
  refreshGames();
  // Bản sao sinh ra khi hai máy cùng sửa cũng cần được đưa lên trong lượt này
  const done = new Set<string>();
  const waiting = () => [...new Set([...rows.keys(), ...Object.keys(readSync().synced), ...useGames.getState().games.map((g) => g.id)])].find((id) => !done.has(id));
  for (let id = waiting(); id; refreshGames(), id = waiting()) {
    done.add(id);
    try {
      let ok = await syncOne(remote, id, rows.get(id) ?? null);
      for (let attempt = 0; !ok; attempt++) {
        if (attempt === 4) throw refused("Nhiều máy đang ghi cùng lúc");
        ok = await syncOne(remote, id, (await remote.get(id))?.writeId ?? null);
      }
    } catch (error) {
      // Một game bị từ chối, ví dụ quá lớn, không được chặn các game khác
      if (!(error as { code?: string }).code) throw error;
      problem = error;
    }
  }
  if (problem) throw problem;
}
