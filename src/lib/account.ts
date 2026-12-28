import type { SupabaseClient, User } from "@supabase/supabase-js";
import { create } from "zustand";
import { asGame, clearGames, useGames } from "./games";
import { hasUnsavedGames, syncGames, type GamesRemote } from "./games-sync";
import { useProgress } from "./progress";
import { clearLocal, hasUnsaved, reloadLocal, syncProgress, useSync, type Remote } from "./sync";

const URL_ = process.env.NEXT_PUBLIC_SUPABASE_URL;
const KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

/** Chưa nối Supabase thì app chạy như cũ, chỉ lưu trong trình duyệt. */
export const accountsEnabled = Boolean(URL_ && KEY);

type Account = {
  /** Đã biết chắc là có đăng nhập hay không. */
  ready: boolean;
  user: { id: string; email: string; name: string } | null;
  sync: "saving" | "saved" | "error";
  /** Như `sync`, cho các game tự làm. */
  games: "saving" | "saved" | "error";
  /** Vừa mở link đặt lại mật khẩu. */
  recovering: boolean;
  /** Link trong email đã hỏng hoặc đăng nhập bằng dịch vụ ngoài bị từ chối. */
  linkFailed: boolean;
};
export const useAccount = create<Account>()(() => ({ ready: false, user: null, sync: "saving", games: "saving", recovering: false, linkFailed: false }));

let loading: Promise<SupabaseClient> | undefined;
export function supabase(): Promise<SupabaseClient> {
  loading ??= import("@supabase/supabase-js").then(({ createClient }) => createClient(URL_!, KEY!));
  return loading;
}

async function remoteFor(userId: string): Promise<Remote> {
  const table = (await supabase()).from.bind(await supabase());
  return {
    pull: async () => {
      const { data, error } = await table("progress").select("data, write_id").eq("user_id", userId).maybeSingle();
      if (error) throw error;
      return data && { data: data.data, writeId: data.write_id };
    },
    push: async ({ data, writeId }, seen) => {
      const row = { data, write_id: writeId, updated_at: new Date().toISOString() };
      if (seen === null) {
        const { error } = await table("progress").insert({ user_id: userId, ...row });
        if (error && error.code !== "23505") throw error;
        return !error;
      }
      const { data: written, error } = await table("progress").update(row).eq("user_id", userId).eq("write_id", seen).select("write_id");
      if (error) throw error;
      return written.length === 1;
    },
  };
}

async function gamesFor(userId: string): Promise<GamesRemote> {
  const client = await supabase();
  const table = () => client.from("games");
  return {
    list: async () => {
      const { data, error } = await table().select("id, write_id").eq("user_id", userId);
      if (error) throw error;
      return data.map((r) => ({ id: r.id, writeId: r.write_id }));
    },
    get: async (id) => {
      const { data, error } = await table().select("data, write_id").eq("user_id", userId).eq("id", id).maybeSingle();
      if (error) throw error;
      if (!data) return null;
      const game = asGame(data.data, id);
      if (!game) throw Object.assign(new Error("Game trên tài khoản bị hỏng"), { code: "local" });
      return { game, writeId: data.write_id };
    },
    put: async (game, writeId, seen) => {
      const row = { data: game, write_id: writeId, updated_at: new Date().toISOString() };
      if (seen === null) {
        const { error } = await table().insert({ user_id: userId, id: game.id, ...row });
        if (error && error.code !== "23505") throw error;
        return !error;
      }
      const { data, error } = await table().update(row).eq("user_id", userId).eq("id", game.id).eq("write_id", seen).select("write_id");
      if (error) throw error;
      return data.length === 1;
    },
    remove: async (id, seen) => {
      const { data, error } = await table().delete().eq("user_id", userId).eq("id", id).eq("write_id", seen).select("write_id");
      if (error) throw error;
      return data.length === 1;
    },
  };
}
/** Chủ trang chưa chạy phần SQL tạo bảng games: thử lại liên tục cũng vô ích. */
const noTable = (error: unknown) => ["PGRST205", "42P01"].includes((error as { code?: string }).code ?? "");

let timer: ReturnType<typeof setTimeout> | undefined;
let queue: Promise<unknown> = Promise.resolve();

/** Đồng bộ ngay. Mỗi lúc chỉ một lượt, kể cả khi mở nhiều tab. */
export function syncNow(): Promise<boolean> {
  clearTimeout(timer);
  const run = async (): Promise<boolean> => {
    const user = useAccount.getState().user;
    if (!user) return false;
    const retry = () => { clearTimeout(timer); timer = setTimeout(syncNow, 30_000); };
    let ok = true;
    useAccount.setState({ sync: "saving", games: "saving" });
    try {
      await syncProgress(await remoteFor(user.id), user.id);
      useAccount.setState({ sync: "saved" });
    } catch (error) {
      console.warn("Chưa đồng bộ được tiến độ", error);
      useAccount.setState({ sync: "error" });
      retry();
      ok = false;
      // Mất mạng thì phần game cũng hỏng, đừng bắt người dùng chờ thêm một lượt
      if (!(error as { code?: string }).code) {
        useAccount.setState({ games: "error" });
        return false;
      }
    }
    try {
      await syncGames(await gamesFor(user.id), user.id);
      // Vừa sửa thêm trong lúc gửi: lượt sau đã được hẹn
      useAccount.setState({ games: hasUnsavedGames() ? "saving" : "saved" });
    } catch (error) {
      console.warn("Chưa đồng bộ được game", error);
      useAccount.setState({ games: hasUnsavedGames() || !noTable(error) ? "error" : "saved" });
      if (!noTable(error)) retry();
      ok = false;
    }
    return ok;
  };
  const next = queue.then(async (): Promise<boolean> => (navigator.locks ? await navigator.locks.request("unilingo-sync", run) : run()));
  queue = next.catch(() => {});
  return next;
}

function setUser(user: User | undefined) {
  const before = useAccount.getState().user?.id;
  const name = user?.user_metadata.full_name || user?.user_metadata.name || user?.email?.split("@")[0] || "Học viên";
  useAccount.setState({ ready: true, user: user ? { id: user.id, email: user.email ?? "", name } : null });
  if (user && user.id !== before) void syncNow();
}

/** Gọi một lần khi mở app. Trả về hàm dọn dẹp. */
export function startAccount(): () => void {
  // Đọc trước khi Supabase dọn địa chỉ trang
  const params = new URLSearchParams(`${window.location.hash.slice(1)}&${window.location.search.slice(1)}`);
  if (params.get("type") === "recovery") useAccount.setState({ recovering: true });
  if (params.has("error_description")) useAccount.setState({ linkFailed: true });

  let stopped = false;
  let unsubscribe = () => {};
  void supabase().then((client) => {
    if (stopped) return;
    const { data } = client.auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY") useAccount.setState({ recovering: true });
      setUser(session?.user);
    });
    unsubscribe = () => data.subscription.unsubscribe();
  }, () => useAccount.setState({ ready: true }));

  const stopWatching = useProgress.subscribe(() => {
    if (!useAccount.getState().user || !hasUnsaved()) return;
    clearTimeout(timer);
    timer = setTimeout(syncNow, 1500);
  });
  const stopGames = useGames.subscribe((s, old) => {
    if (s.edits === old.edits || !useAccount.getState().user) return;
    if (useAccount.getState().games !== "saving") useAccount.setState({ games: "saving" });
    clearTimeout(timer);
    timer = setTimeout(syncNow, 2500);
  });
  const onVisibility = () => {
    if (useAccount.getState().user && (document.visibilityState === "visible" || hasUnsaved() || hasUnsavedGames())) void syncNow();
  };
  const onOnline = () => void syncNow();
  const onStorage = (e: StorageEvent) => {
    if (e.key === "unilingo" || e.key === "unilingo-sync") void reloadLocal();
  };
  document.addEventListener("visibilitychange", onVisibility);
  window.addEventListener("online", onOnline);
  window.addEventListener("storage", onStorage);
  return () => {
    stopped = true;
    clearTimeout(timer);
    unsubscribe();
    stopWatching();
    stopGames();
    document.removeEventListener("visibilitychange", onVisibility);
    window.removeEventListener("online", onOnline);
    window.removeEventListener("storage", onStorage);
  };
}

/** Trả false khi còn phần chưa lưu lên mạng và chưa được phép bỏ. */
export async function signOut(discardUnsaved: boolean): Promise<boolean> {
  if (!(await syncNow()) && !discardUnsaved && (hasUnsaved() || hasUnsavedGames() || useSync.getState().owner === null)) return false;
  const { auth } = await supabase();
  // Xóa trước khi chờ mạng: đóng tab giữa chừng cũng không để lại tiến độ và game cho người dùng sau
  useAccount.setState({ user: null });
  clearLocal();
  clearGames();
  await auth.signOut({ scope: "local" });
  return true;
}

const messages: Record<string, string> = {
  invalid_credentials: "Email hoặc mật khẩu chưa đúng.",
  user_already_exists: "Email này đã có tài khoản. Hãy đăng nhập.",
  email_exists: "Email này đã có tài khoản. Hãy đăng nhập.",
  weak_password: "Mật khẩu yếu quá, hãy chọn mật khẩu dài hơn.",
  same_password: "Mật khẩu mới phải khác mật khẩu cũ.",
  email_not_confirmed: "Bạn chưa xác nhận email. Hãy mở link trong hộp thư.",
  email_address_invalid: "Email này không hợp lệ.",
  email_address_not_authorized: "Hiện chưa gửi được email tới địa chỉ này. Hãy thử cách đăng nhập khác.",
  over_email_send_rate_limit: "Đã gửi quá nhiều email. Hãy thử lại sau một giờ.",
  over_request_rate_limit: "Bạn thử hơi nhiều lần. Hãy đợi vài phút.",
  signup_disabled: "Hiện chưa mở đăng ký mới.",
};
export function authMessage(error: { code?: string }): string {
  return messages[error.code ?? ""] ?? "Chưa kết nối được. Hãy kiểm tra mạng rồi thử lại.";
}

export type AuthMethods = { google: boolean; github: boolean; email: boolean; canSendEmail: boolean };
/** Hỏi Supabase xem đang bật những cách đăng nhập nào. */
export async function authMethods(): Promise<AuthMethods> {
  const res = await fetch(`${URL_}/auth/v1/settings`, { headers: { apikey: KEY! } });
  if (!res.ok) throw new Error(`settings ${res.status}`);
  const s = await res.json();
  return { google: !!s.external.google, github: !!s.external.github, email: !!s.external.email, canSendEmail: !s.mailer_autoconfirm };
}
