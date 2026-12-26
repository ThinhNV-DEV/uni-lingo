import { useSyncExternalStore } from "react";

const TICK_MS = 15_000;
let now = 0;

function subscribe(notify: () => void) {
  const timer = setInterval(() => { now = Date.now(); notify(); }, TICK_MS);
  return () => clearInterval(timer);
}
function read() {
  if (Date.now() - now > TICK_MS) now = Date.now();
  return now;
}

/** Giờ hiện tại, tự cập nhật để tim hồi và ngày mới hiện ra mà không cần tải lại. */
export function useNow() {
  return new Date(useSyncExternalStore(subscribe, read, () => 0));
}
