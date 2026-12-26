import { useSyncExternalStore } from "react";

const never = () => () => {};

/** false trong HTML dựng sẵn, true khi đã đọc được tiến độ trong trình duyệt. */
export function useHydrated() {
  return useSyncExternalStore(never, () => true, () => false);
}
