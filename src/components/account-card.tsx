"use client";

import { useState, type ReactNode } from "react";
import { accountsEnabled, signOut, syncNow, useAccount } from "@/lib/account";
import { Button, ButtonLink } from "./ui";

/** Tên, chỉ số và tình trạng lưu tiến độ ở đầu trang Hồ sơ. */
export function AccountCard({ children }: { children: ReactNode }) {
  const { ready, user, sync, games } = useAccount();
  const failed = sync === "error" || games === "error";
  const [leaving, setLeaving] = useState<"no" | "busy" | "unsaved">("no");

  async function leave(discard: boolean) {
    setLeaving("busy");
    try {
      setLeaving((await signOut(discard)) ? "no" : "unsaved");
    } catch {
      setLeaving("unsaved");
    }
  }

  if (!user) {
    return (
      <>
        <p className="text-xl font-bold">Học viên khách</p>
        {children}
        <p className="text-sm text-muted">Tiến độ và game tự làm đang lưu trong trình duyệt này. Xóa dữ liệu trình duyệt sẽ mất hết.</p>
        {accountsEnabled && ready && <ButtonLink href="/account">Đăng nhập để lưu tiến độ</ButtonLink>}
      </>
    );
  }
  return (
    <>
      <div>
        <p className="text-xl font-bold wrap-anywhere">{user.name}</p>
        <p className="text-sm text-muted wrap-anywhere">{user.email}</p>
      </div>
      {children}
      <p role="status" className={`text-sm font-semibold ${failed ? "text-bad-ink" : "text-muted"}`}>
        {sync === "error" ? "Chưa lưu được lên tài khoản. Tiến độ và game vẫn còn trên máy này."
          : games === "error" ? "Đã lưu tiến độ, nhưng chưa lưu được hết game lên tài khoản. Game vẫn còn trên máy này."
          : sync === "saving" || games === "saving" ? "Đang lưu..." : "Đã lưu lên tài khoản."}
        {failed && <button type="button" onClick={() => syncNow()} className="ml-2 min-h-11 underline">Thử lại</button>}
      </p>
      {leaving === "unsaved" ? (
        <div>
          <p className="mb-3 font-bold">Có tiến độ hoặc game chưa lưu được lên tài khoản. Đăng xuất bây giờ sẽ mất phần đó.</p>
          <div className="flex flex-wrap gap-3">
            <Button tone="plain" onClick={() => setLeaving("no")}>Ở lại</Button>
            <Button tone="bad" onClick={() => leave(true)}>Vẫn đăng xuất</Button>
          </div>
        </div>
      ) : (
        <Button tone="plain" disabled={leaving === "busy"} onClick={() => leave(false)}>{leaving === "busy" ? "Đang đăng xuất..." : "Đăng xuất"}</Button>
      )}
    </>
  );
}
