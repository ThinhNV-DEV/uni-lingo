"use client";

import { useEffect } from "react";
import { accountsEnabled, startAccount } from "@/lib/account";

/** Giữ đăng nhập và đồng bộ tiến độ ở mọi trang. Không vẽ gì. */
export function AccountSync() {
  useEffect(() => (accountsEnabled ? startAccount() : undefined), []);
  return null;
}
