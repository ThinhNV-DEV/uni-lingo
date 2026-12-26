import { create } from "zustand";
import { persist } from "zustand/middleware";
import { mergeProgress, pickProgress, sameProgress } from "./merge";
import { emptyProgress, useProgress, type Progress } from "./progress";

type Row = { data: Progress; writeId: string };
export type Remote = {
  pull: () => Promise<Row | null>;
  /** Ghi nếu bản trên mạng vẫn là `seen` (null: chưa có bản nào). Trả false khi máy khác đã ghi trước. */
  push: (row: Row, seen: string | null) => Promise<boolean>;
};

type SyncState = {
  /** Tài khoản sở hữu tiến độ trong trình duyệt này, null khi là khách. */
  owner: string | null;
  /** Bản trên mạng mà máy này thấy lần cuối. */
  base: Progress;
  /** Lần ghi chưa rõ kết quả, ví dụ mất mạng ngay lúc gửi. */
  pending: Row | null;
};
const guest: SyncState = { owner: null, base: emptyProgress, pending: null };
export const useSync = create<SyncState>()(persist(() => guest, { name: "unilingo-sync", version: 1 }));

export const localProgress = () => pickProgress(useProgress.getState());

export function hasUnsaved(): boolean {
  return !sameProgress(localProgress(), useSync.getState().base);
}

/** Đọc lại từ trình duyệt vì tab khác có thể vừa ghi. */
export async function reloadLocal() {
  await Promise.all([useProgress.persist.rehydrate(), useSync.persist.rehydrate()]);
}

export function clearLocal() {
  useProgress.setState(emptyProgress);
  useSync.setState(guest);
}

export async function syncProgress(remote: Remote, userId: string): Promise<void> {
  for (let attempt = 0; attempt < 5; attempt++) {
    const row = await remote.pull();
    const cloud = row && pickProgress(row.data);
    await reloadLocal();

    const { owner, pending } = useSync.getState();
    let { base } = useSync.getState();
    let local = localProgress();
    if (owner === null) {
      // Khách vừa đăng nhập: cộng phần đã học vào tài khoản
      base = emptyProgress;
      if (cloud) local = { ...local, resetAt: cloud.resetAt };
    } else if (owner !== userId) {
      // Tiến độ còn lại của người khác, không được trộn vào tài khoản này
      base = emptyProgress;
      local = { ...emptyProgress, resetAt: cloud?.resetAt ?? 0 };
    } else if (pending && pending.writeId === row?.writeId) {
      base = pending.data; // Lần ghi trước thật ra đã tới nơi
    }

    const merged = cloud ? mergeProgress(base, local, cloud) : local;
    useProgress.setState(merged);
    if (cloud && sameProgress(merged, cloud)) {
      useSync.setState({ owner: userId, base: cloud, pending: null });
      return;
    }
    const next: Row = { data: merged, writeId: crypto.randomUUID() };
    useSync.setState({ owner: userId, base: cloud ?? emptyProgress, pending: next });
    if (await remote.push(next, row?.writeId ?? null)) {
      useSync.setState({ base: merged, pending: null });
      return;
    }
  }
  throw new Error("Nhiều máy đang ghi cùng lúc");
}
