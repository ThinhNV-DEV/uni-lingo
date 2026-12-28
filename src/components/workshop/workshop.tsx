"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { challenges, type Challenge } from "@/content/challenges";
import { accountsEnabled, useAccount } from "@/lib/account";
import { CsharpRuntime, type RuntimeStatus } from "@/lib/csharp";
import { deleteGame, loadGame, newGame, refreshGames, saveGame, useGames, watchOtherTabs, type ScriptFile } from "@/lib/games";
import { isDoc, toDoc, type SceneDoc } from "@/lib/scene-doc";
import { useHydrated } from "@/lib/use-hydrated";
import { Button } from "../ui";
import { Editor, type Work } from "./editor";

const codeKey = (id: string) => `unilingo-code-${id}`;
const sceneKey = (id: string) => `unilingo-scene-${id}`;

/** Thử thách kèm phần code và cảnh đang làm dở trong trình duyệt. */
function openChallenge(c: Challenge): Work {
  const base = toDoc(c.scene);
  let code = c.code;
  let doc = base;
  try {
    code = localStorage.getItem(codeKey(c.id)) ?? code;
    const saved = JSON.parse(localStorage.getItem(sceneKey(c.id)) ?? "null") as Partial<SceneDoc> | null;
    const merged = saved && { ...base, ...saved };
    if (isDoc(merged)) doc = merged;
  } catch { /* Trình duyệt chặn lưu trữ hoặc bản nháp hỏng: dùng cảnh gốc */ }
  return { id: c.id, name: c.title, challenge: c, base, doc, files: [{ id: 1, code }] };
}
function saveChallenge(c: Challenge, base: SceneDoc, files: ScriptFile[], doc: SceneDoc): boolean {
  try {
    if (files[0].code === c.code) localStorage.removeItem(codeKey(c.id));
    else localStorage.setItem(codeKey(c.id), files[0].code);
    // Chưa thêm bớt object nào thì chỉ lưu các ô đã sửa, để sau này cảnh gốc có cập nhật vẫn nhận được
    const { objects, edits } = doc;
    if (objects === base.objects && !edits.length) localStorage.removeItem(sceneKey(c.id));
    else localStorage.setItem(sceneKey(c.id), JSON.stringify(objects === base.objects ? { edits } : { objects, edits }));
    return true;
  } catch {
    return false;
  }
}

export function Workshop() {
  const hydrated = useHydrated();
  const params = useSearchParams();
  const router = useRouter();
  const [status, setStatus] = useState<RuntimeStatus>({ state: "loading", progress: 0 });
  const runtime = useRef<CsharpRuntime>(null);

  const boot = useCallback(() => {
    runtime.current?.dispose();
    runtime.current = new CsharpRuntime(setStatus);
  }, []);
  useEffect(() => {
    boot();
    refreshGames();
    const unwatch = watchOtherTabs();
    return () => { unwatch(); runtime.current?.dispose(); };
  }, [boot]);

  const game = params.get("g");
  // Game đang mở vừa được thay bằng bản từ máy khác hoặc tab khác: nạp lại
  const outside = useGames((s) => (game && s.outside[game]) || 0);

  if (!hydrated) return <h1 className="p-6 text-xl font-bold">Đang mở xưởng...</h1>;
  const challenge = challenges.find((c) => c.id === params.get("c")) ?? challenges[0];
  const openGame = (id: string) => router.push(`/workshop?g=${id}`, { scroll: false });
  return (
    <Loader
      key={game ? `${game}.${outside}` : challenge.id}
      open={() => {
        if (!game) return openChallenge(challenge);
        const saved = loadGame(game);
        return saved && { id: saved.id, name: saved.name, files: saved.files, doc: saved.doc };
      }}
      render={(work) => (
        <Editor
          work={work}
          runtime={() => runtime.current!}
          status={status}
          onRetry={boot}
          onSave={({ name, files, doc }) => (work.challenge ? saveChallenge(work.challenge, work.base!, files, doc) : saveGame({ id: work.id, name, files, doc }))}
          onOpenChallenge={(id) => router.push(`/workshop?c=${id}`, { scroll: false })}
          onOpenGame={openGame}
          onNewGame={() => {
            const made = newGame();
            const kept = saveGame(made);
            refreshGames();
            if (kept) openGame(made.id);
            return kept;
          }}
          onDeleteGame={(id) => {
            deleteGame(id);
            if (id === work.id) router.replace("/workshop", { scroll: false });
          }}
          onNext={() => {
            const next = challenges[challenges.indexOf(challenge) + 1];
            router.push(next ? `/workshop?c=${next.id}` : "/profile");
          }}
        />
      )}
      onMissing={() => router.replace("/workshop", { scroll: false })}
    />
  );
}

function Loader({ open, render, onMissing }: { open: () => Work | null; render: (work: Work) => React.ReactNode; onMissing: () => void }) {
  const [work] = useState(open);
  const looking = useAccount((s) => accountsEnabled && (!s.ready || (s.user !== null && s.games === "saving")));
  if (work) return render(work);
  if (looking) return <h1 className="p-6 text-xl font-bold">Đang tải game từ tài khoản...</h1>;
  return (
    <div className="grid h-full place-items-center p-6 text-center">
      <div>
        <h1 className="text-xl font-bold">Không tìm thấy game này</h1>
        <p className="mt-1 mb-4 text-muted">Có thể nó đã bị xóa, hoặc được tạo ở máy khác. Đăng nhập cùng tài khoản để thấy game từ máy khác.</p>
        <Button onClick={onMissing}>Về Xưởng</Button>
      </div>
    </div>
  );
}
