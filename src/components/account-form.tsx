"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { accountsEnabled, authMessage, authMethods, supabase, useAccount, type AuthMethods } from "@/lib/account";
import { useProgress } from "@/lib/progress";
import { useHydrated } from "@/lib/use-hydrated";
import { Cubi } from "./art/cubi";
import { Button, ButtonLink, PageTitle } from "./ui";

type Mode = "signin" | "signup" | "forgot" | "newPassword";
const copy: Record<Mode, { title: string; submit: string }> = {
  signin: { title: "Đăng nhập", submit: "Đăng nhập" },
  signup: { title: "Tạo tài khoản", submit: "Tạo tài khoản" },
  forgot: { title: "Quên mật khẩu", submit: "Gửi link đặt lại" },
  newPassword: { title: "Đặt mật khẩu mới", submit: "Lưu mật khẩu" },
};
const back = () => `${window.location.origin}/account`;

export function AccountForm() {
  const router = useRouter();
  const hydrated = useHydrated();
  const xp = useProgress((s) => s.xp);
  const { user, recovering, linkFailed } = useAccount();
  const [chosen, setMode] = useState<Mode>("signin");
  const mode = recovering ? "newPassword" : chosen;
  const [methods, setMethods] = useState<AuthMethods | "error" | null>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const [notice, setNotice] = useState("");

  const load = () => authMethods().then(setMethods, () => setMethods("error"));
  useEffect(() => {
    if (accountsEnabled) void load();
  }, []);
  useEffect(() => {
    if (user && !recovering) router.replace("/profile");
  }, [user, recovering, router]);

  if (!accountsEnabled) {
    return <PageTitle title="Đăng nhập">Trang này chưa bật tài khoản. Tiến độ của bạn vẫn được lưu trong trình duyệt.</PageTitle>;
  }

  async function run(action: () => Promise<{ error: { code?: string } | null }>, done?: () => void) {
    setBusy(true);
    setProblem("");
    setNotice("");
    try {
      const { error } = await action();
      if (error) setProblem(authMessage(error));
      else done?.();
    } catch {
      setProblem(authMessage({}));
    }
    setBusy(false);
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    const { auth } = await supabase();
    if (mode === "signin") return run(() => auth.signInWithPassword({ email, password }));
    if (mode === "forgot") return run(() => auth.resetPasswordForEmail(email, { redirectTo: back() }), () => setNotice("Nếu email này có tài khoản, link đặt lại mật khẩu đang trên đường tới."));
    if (mode === "newPassword") return run(() => auth.updateUser({ password }), () => useAccount.setState({ recovering: false }));
    return run(async () => {
      const { data, error } = await auth.signUp({ email, password, options: { emailRedirectTo: back() } });
      if (!error && !data.session) setNotice("Đã gửi email xác nhận. Mở link trong hộp thư là xong.");
      return { error };
    });
  }

  const oauth = (provider: "google" | "github") =>
    run(async () => (await supabase()).auth.signInWithOAuth({ provider, options: { redirectTo: back() } }));

  function go(next: Mode) {
    setMode(next);
    setProblem("");
    setNotice("");
  }

  const field = "mt-1.5 min-h-13 w-full rounded-xl border-2 border-line bg-card px-4 text-lg text-ink focus:border-brand focus:outline-none";
  const link = "min-h-11 font-bold text-brand-ink underline";
  const social = methods && methods !== "error" && mode !== "newPassword" && mode !== "forgot" ? methods : null;

  return (
    <div className="mx-auto max-w-md">
      <div className="flex items-end gap-4">
        <Cubi className="mb-6 w-24 shrink-0" mood={problem ? "sad" : "happy"} />
        <PageTitle title={copy[mode].title}>
          {mode === "newPassword" ? "Chọn mật khẩu mới cho tài khoản của bạn." : hydrated && xp > 0 ? `${xp} XP bạn đã có sẽ được cộng vào tài khoản.` : "Học tiếp trên máy nào cũng được."}
        </PageTitle>
      </div>

      {methods === "error" && mode !== "newPassword" ? (
        <div role="alert">
          <p className="mb-4 font-semibold">Chưa kết nối được máy chủ tài khoản. Bạn vẫn học bình thường, tiến độ lưu trên máy này.</p>
          <div className="flex flex-wrap gap-3">
            <Button onClick={() => { setMethods(null); void load(); }}>Thử lại</Button>
            <ButtonLink href="/learn" tone="plain">Về bản đồ</ButtonLink>
          </div>
        </div>
      ) : methods === null && mode !== "newPassword" ? (
        <p role="status" className="text-muted">Đang mở...</p>
      ) : social && !social.google && !social.github && !social.email ? (
        <div>
          <p className="mb-4 font-semibold">Đăng nhập đang tạm đóng. Bạn vẫn học bình thường, tiến độ lưu trên máy này.</p>
          <ButtonLink href="/learn">Về bản đồ</ButtonLink>
        </div>
      ) : (
        <>
          {social && (social.google || social.github) && (
            <div className="mb-6 space-y-3">
              {social.google && <Button tone="plain" className="w-full" disabled={busy} onClick={() => oauth("google")}><GoogleMark /> Tiếp tục với Google</Button>}
              {social.github && <Button tone="plain" className="w-full" disabled={busy} onClick={() => oauth("github")}><GitHubMark /> Tiếp tục với GitHub</Button>}
              {social.email && <p className="pt-2 text-center text-sm text-muted">hoặc dùng email</p>}
            </div>
          )}
          {(!social || social.email) && (
            <form onSubmit={submit} className="space-y-4">
              {mode !== "newPassword" && (
                <label className="block font-bold">Email
                  <input type="email" name="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className={field} />
                </label>
              )}
              {mode !== "forgot" && (
                <label className="block font-bold">Mật khẩu
                  <input type="password" name="password" required minLength={mode === "signin" ? undefined : 8} autoComplete={mode === "signin" ? "current-password" : "new-password"} aria-describedby={mode === "signin" ? undefined : "password-hint"} value={password} onChange={(e) => setPassword(e.target.value)} className={field} />
                  {mode !== "signin" && <span id="password-hint" className="mt-1 block text-sm font-normal text-muted">Ít nhất 8 ký tự.</span>}
                </label>
              )}
              <Button type="submit" className="w-full" disabled={busy}>{busy ? "Đợi chút..." : copy[mode].submit}</Button>
            </form>
          )}
          <p role="alert" className="mt-4 font-semibold text-bad-ink empty:hidden">{problem || (linkFailed && !notice && "Link này đã hết hạn hoặc đăng nhập bị hủy. Hãy thử lại.")}</p>
          <p role="status" className="mt-4 font-semibold text-good-ink empty:hidden">{notice}</p>
          {mode !== "newPassword" && (!social || social.email) && (
            <div className="mt-3 flex flex-wrap justify-between gap-x-6">
              {mode === "signin" ? <button type="button" className={link} onClick={() => go("signup")}>Chưa có tài khoản</button> : <button type="button" className={link} onClick={() => go("signin")}>Đã có tài khoản</button>}
              {mode === "signin" && social?.canSendEmail && <button type="button" className={link} onClick={() => go("forgot")}>Quên mật khẩu</button>}
            </div>
          )}
        </>
      )}
    </div>
  );
}

function GoogleMark() {
  return <svg viewBox="0 0 48 48" width="22" height="22" aria-hidden><path fill="#EA4335" d="M24 9.500c3.540 0 6.710 1.220 9.210 3.600l6.850-6.850C35.900 2.380 30.470 0 24 0 14.620 0 6.510 5.380 2.560 13.220l7.980 6.190C12.430 13.720 17.740 9.500 24 9.500z" /><path fill="#4285F4" d="M46.980 24.550c0-1.570-.15-3.090-.38-4.550H24v9.020h12.940c-.58 2.960-2.260 5.480-4.780 7.180l7.730 6c4.510-4.180 7.090-10.360 7.090-17.650z" /><path fill="#FBBC05" d="M10.530 28.590c-.48-1.450-.76-2.990-.76-4.590s.27-3.140.76-4.590l-7.980-6.190C.92 16.460 0 20.120 0 24c0 3.880.92 7.540 2.560 10.780l7.970-6.190z" /><path fill="#34A853" d="M24 48c6.480 0 11.930-2.130 15.890-5.810l-7.730-6c-2.150 1.450-4.920 2.300-8.160 2.300-6.260 0-11.570-4.220-13.470-9.910l-7.980 6.190C6.510 42.620 14.620 48 24 48z" /></svg>;
}
function GitHubMark() {
  return <svg viewBox="0 0 16 16" width="22" height="22" fill="currentColor" aria-hidden><path d="M8 0C3.580 0 0 3.580 0 8c0 3.540 2.290 6.530 5.470 7.590.4.070.55-.17.55-.38 0-.19-.010-.82-.010-1.490-2.010.37-2.530-.49-2.690-.94-.09-.23-.48-.94-.82-1.130-.28-.15-.68-.52-.010-.53.63-.010 1.080.58 1.230.82.72 1.210 1.870.87 2.330.66.070-.52.28-.87.51-1.070-1.780-.2-3.640-.89-3.640-3.950 0-.87.31-1.590.82-2.150-.08-.2-.36-1.020.08-2.120 0 0 .67-.21 2.200.82a7.600 7.600 0 0 1 4 0c1.530-1.040 2.200-.82 2.200-.82.44 1.100.16 1.920.08 2.120.51.56.82 1.270.82 2.150 0 3.070-1.870 3.750-3.650 3.950.29.25.54.73.54 1.480 0 1.070-.010 1.930-.010 2.200 0 .21.15.46.55.38A8 8 0 0 0 16 8c0-4.420-3.580-8-8-8z" /></svg>;
}
