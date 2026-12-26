"use client";

import { Check, Lightbulb, Play, RotateCcw, Square } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { challenges, judge, type Challenge } from "@/content/challenges";
import { CsharpRuntime, explainDiagnostic, explainRuntimeError, RuntimeHungError, type Diagnostic, type RuntimeStatus } from "@/lib/csharp";
import { useProgress } from "@/lib/progress";
import { play } from "@/lib/sound";
import { useHydrated } from "@/lib/use-hydrated";
import { Cubi, UNIT_HATS } from "../art/cubi";
import { Bar, Button, PageTitle } from "../ui";
import { CodeEditor } from "./code-editor";
import { GameView, previewOf, type GameHandle } from "./game-view";

const MAX_LOG_LINES = 100;
const KEY_LABELS: Record<string, string> = { KeyA: "A", KeyD: "D", KeyW: "W", KeyS: "S", Space: "Space" };
type Line = { level: "log" | "warning" | "error"; text: string };
type Phase = "idle" | "compiling" | "running" | "won" | "lost";
type Tab = "code" | "game";

const draftKey = (id: string) => `unilingo-code-${id}`;
function readDraft(c: Challenge) {
  try { return localStorage.getItem(draftKey(c.id)) ?? c.code; } catch { return c.code; }
}
function saveDraft(id: string, code: string | null) {
  try {
    if (code === null) localStorage.removeItem(draftKey(id));
    else localStorage.setItem(draftKey(id), code);
  } catch { /* Trình duyệt chặn lưu trữ: vẫn chạy được, chỉ không nhớ bản nháp */ }
}

export function Workshop() {
  const hydrated = useHydrated();
  const params = useSearchParams();
  const router = useRouter();
  const solved = useProgress((s) => s.challenges);
  const [status, setStatus] = useState<RuntimeStatus>({ state: "loading", progress: 0 });
  const runtime = useRef<CsharpRuntime>(null);
  const current = challenges.find((c) => c.id === params.get("c")) ?? challenges[0];

  const boot = useCallback(() => {
    runtime.current?.dispose();
    runtime.current = new CsharpRuntime(setStatus);
  }, []);
  useEffect(() => {
    boot();
    return () => runtime.current?.dispose();
  }, [boot]);

  return (
    <>
      <div className="max-lg:sr-only"><PageTitle title="Xưởng code">Sửa code, nhấn Chạy, xem nhân vật làm theo.</PageTitle></div>
      <div className="mb-4 flex gap-2 overflow-x-auto p-1 md:flex-wrap" role="group" aria-label="Chọn thử thách">
        {challenges.map((c) => (
          <button key={c.id} type="button" aria-pressed={c === current} onClick={() => router.replace(`/workshop?c=${c.id}`, { scroll: false })} className={`flex min-h-11 shrink-0 items-center gap-2 rounded-xl border-2 px-4 font-bold ${c === current ? "border-brand bg-brand-soft text-brand-ink" : "border-line bg-card text-muted"}`}>
            {solved.includes(c.id) && <Check size={18} strokeWidth={4} className="text-good-ink" aria-label="Đã vượt" />} {c.title}
          </button>
        ))}
      </div>
      {status.state === "loading" && (
        <div className="mb-4 rounded-2xl bg-brand-soft p-4 font-bold text-brand-ink">
          <p className="mb-2">{status.progress < 1 ? "Đang tải máy chạy C# (khoảng 8 MB, chỉ lần đầu)..." : "Đang khởi động C#..."}</p>
          <Bar value={status.progress} label="Tải máy chạy C#" />
        </div>
      )}
      {status.state === "failed" && (
        <div role="alert" className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-bad-soft p-4 font-bold text-bad-ink">
          Không tải được máy chạy C#. Kiểm tra kết nối mạng rồi thử lại. <Button tone="bad" onClick={boot}>Thử lại</Button>
        </div>
      )}
      {hydrated && (
        <Bench
          key={current.id}
          challenge={current}
          runtime={() => runtime.current!}
          ready={status.state === "ready"}
          onNext={() => {
            const next = challenges[challenges.indexOf(current) + 1];
            router.push(next ? `/workshop?c=${next.id}` : "/profile");
          }}
        />
      )}
    </>
  );
}

function Bench({ challenge, runtime, ready, onNext }: { challenge: Challenge; runtime: () => CsharpRuntime; ready: boolean; onNext: () => void }) {
  const code = useRef("");
  const [start, setStart] = useState(() => ({ code: readDraft(challenge), version: 0 }));
  const [diagnostics, setDiagnostics] = useState<Diagnostic[]>([]);
  const [lines, setLines] = useState<Line[]>([]);
  const [phase, setPhase] = useState<Phase>("idle");
  const [tab, setTab] = useState<Tab>("code");
  const [hint, setHint] = useState(false);
  const [xp, setXp] = useState(0);
  const [keys] = useState(() => new Set<string>());
  const game = useRef<GameHandle>(null);
  // Mỗi lần chạy có một số riêng; số đổi thì vòng lặp cũ tự dừng
  const runId = useRef(0);
  const completeChallenge = useProgress((s) => s.completeChallenge);

  useEffect(() => {
    code.current = start.code;
  }, [start]);
  useEffect(() => {
    game.current?.show(previewOf(challenge.scene));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- cần giá trị mới nhất để dừng lần chạy hiện tại
    return () => { runId.current++; };
  }, [challenge]);

  const say = (more: Line[]) => { if (more.length) setLines((old) => [...old, ...more].slice(-MAX_LOG_LINES)); };

  function stop() {
    runId.current++;
    setPhase("idle");
    game.current?.show(previewOf(challenge.scene));
  }

  async function run() {
    const id = ++runId.current;
    const alive = () => id === runId.current;
    setLines([]);
    setDiagnostics([]);
    setPhase("compiling");
    keys.clear();
    try {
      const built = await runtime().compile(code.current);
      if (!alive()) return;
      setDiagnostics(built.diagnostics);
      if (!built.ok) { setPhase("idle"); return; }
      let snapshot = await runtime().load(challenge.scene);
      if (!alive()) return;
      setPhase("running");
      setTab("game");
      game.current?.focus();
      let last = performance.now();
      while (true) {
        say(snapshot.logs);
        if (snapshot.error) {
          say([{ level: "error", text: explainRuntimeError(snapshot.error) }]);
          setPhase("idle");
          return;
        }
        game.current?.show(snapshot.objects);
        const verdict = judge(challenge.goal, snapshot);
        if (verdict !== "playing") {
          setPhase(verdict);
          play(verdict === "won" ? "win" : "wrong");
          if (verdict === "won") setXp(completeChallenge(challenge.id));
          return;
        }
        const now = await new Promise<number>(requestAnimationFrame);
        if (!alive()) return;
        const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
        last = now;
        snapshot = await runtime().step(dt, keys);
        if (!alive()) return;
      }
    } catch (error) {
      if (!alive()) return;
      setPhase("idle");
      say([{ level: "error", text: error instanceof RuntimeHungError ? "Code chạy quá lâu hoặc gọi chính nó mãi không dừng, nên đã bị tắt. C# đang khởi động lại." : String(error) }]);
    }
  }

  const errors = diagnostics.filter((d) => d.severity === "error");
  const busy = phase === "compiling" || phase === "running";
  const pane = "h-[38dvh] min-h-64 overflow-hidden rounded-2xl border-2 border-line lg:h-[56dvh]";

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-60 flex-1">
          <h2 className="text-xl font-bold max-lg:sr-only">{challenge.title}</h2>
          <p>{challenge.task}</p>
          {hint && <p className="mt-2 rounded-xl bg-fire-soft px-3 py-2 font-mono text-sm">{challenge.hint}</p>}
        </div>
        <div className="flex gap-2 max-sm:w-full max-sm:[&>button]:flex-1 max-sm:[&>button]:px-2 max-sm:[&>button]:text-sm">
          <Button tone="plain" aria-expanded={hint} onClick={() => setHint(!hint)}><Lightbulb size={20} /> Gợi ý</Button>
          <Button tone="plain" onClick={() => { stop(); saveDraft(challenge.id, null); setDiagnostics([]); setLines([]); setStart({ code: challenge.code, version: start.version + 1 }); }}><RotateCcw size={20} /> Code gốc</Button>
          {busy ? <Button tone="bad" onClick={stop}><Square size={18} fill="currentColor" /> Dừng</Button> : <Button tone="good" disabled={!ready} onClick={run}><Play size={18} fill="currentColor" /> Chạy</Button>}
        </div>
      </div>

      <div className="mb-3 flex gap-2 lg:hidden" role="group" aria-label="Chọn khung">
        {([["code", "Code"], ["game", "Game"]] as const).map(([id, label]) => (
          <button key={id} type="button" aria-pressed={tab === id} onClick={() => setTab(id)} className={`min-h-11 flex-1 rounded-xl border-2 font-bold ${tab === id ? "border-brand bg-brand-soft text-brand-ink" : "border-line bg-card text-muted"}`}>{label}</button>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className={`${pane} ${tab === "code" ? "" : "max-lg:hidden"}`}>
          <CodeEditor key={start.version} initialCode={start.code} diagnostics={diagnostics} onChange={(c) => { code.current = c; saveDraft(challenge.id, c); }} />
        </div>
        <div className={tab === "game" ? "" : "max-lg:hidden"}>
          <div className={`${pane} relative`}>
            <GameView ref={game} keys={keys} label={`Cảnh game: ${challenge.title}`} />
            {phase === "compiling" && <p role="status" className="absolute inset-x-0 top-4 mx-auto w-fit rounded-xl bg-code px-4 py-2 font-bold text-white">Đang biên dịch...</p>}
            {(phase === "won" || phase === "lost") && (
              <div role="status" className="absolute inset-0 grid place-items-center bg-black/45 p-4">
                <div className="w-full max-w-xs rounded-2xl bg-card p-6 text-center">
                  <Cubi hat={UNIT_HATS[challenge.unit - 1]} mood={phase === "won" ? "cheer" : "sad"} className="mx-auto w-24" />
                  <p className="mt-3 text-xl font-bold">{phase === "won" ? "Vượt thử thách!" : "Hết giờ rồi"}</p>
                  <p className="mb-4 text-muted">{phase === "won" ? (xp ? `+${xp} XP` : "Bạn đã nhận XP cho thử thách này.") : "Sửa code rồi chạy lại nhé."}</p>
                  {phase === "won" ? <Button className="w-full" onClick={onNext}>{challenge === challenges.at(-1) ? "Xem hồ sơ" : "Thử thách tiếp"}</Button> : <Button className="w-full" onClick={() => { stop(); setTab("code"); }}>Sửa code</Button>}
                </div>
              </div>
            )}
          </div>
          {challenge.keys.length > 0 && (
            <div className="mt-3 flex justify-center gap-3" role="group" aria-label="Phím điều khiển">
              {challenge.keys.map((k) => (
                <button
                  key={k}
                  type="button"
                  className="min-h-13 min-w-16 touch-none rounded-2xl border-2 border-b-4 border-line bg-card px-4 font-mono font-bold select-none active:translate-y-0.5 active:bg-brand-soft"
                  onPointerDown={(e) => { e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId); keys.add(k); }}
                  onPointerUp={() => keys.delete(k)}
                  onPointerCancel={() => keys.delete(k)}
                  onContextMenu={(e) => e.preventDefault()}
                >
                  {KEY_LABELS[k]}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      <section aria-label="Console" className="mt-4 min-h-24 rounded-2xl bg-code p-4 text-[15px] text-[#eceaff]" role="log">
        {errors.map((d, i) => (
          <p key={i} className="mb-1 text-[#ff9aa3]"><strong>Dòng {d.line}:</strong> {explainDiagnostic(d)} <span className="font-mono text-sm text-[#a9a2d0]">{d.id}</span></p>
        ))}
        {lines.map((l, i) => (
          <p key={i} className={`font-mono break-words ${l.level === "error" ? "text-[#ff9aa3]" : l.level === "warning" ? "text-[#ffd479]" : ""}`}>{l.text}</p>
        ))}
        {!errors.length && !lines.length && <p className="text-[#a9a2d0]">Kết quả Debug.Log và lỗi sẽ hiện ở đây.</p>}
      </section>
    </div>
  );
}
