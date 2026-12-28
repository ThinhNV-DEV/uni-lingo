"use client";

import { Lightbulb, Pause, Play, RotateCcw, StepForward } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { challenges, judge, type Challenge } from "@/content/challenges";
import { CsharpRuntime, explainDiagnostic, explainRuntimeError, RuntimeHungError, type Diagnostic, type Edit, type RuntimeStatus, type Snapshot } from "@/lib/csharp";
import { useProgress } from "@/lib/progress";
import { play } from "@/lib/sound";
import { useHydrated } from "@/lib/use-hydrated";
import { Cubi, UNIT_HATS } from "../art/cubi";
import { Button } from "../ui";
import { CodeEditor, type CodeHandle } from "./code-editor";
import { Console, type Entry } from "./console";
import { GameView, type GameHandle } from "./game-view";
import { Hierarchy } from "./hierarchy";
import { Inspector } from "./inspector";
import { Panel, Splitter } from "./panel";
import { Project } from "./project";
import { SceneView, type SceneHandle } from "./scene-view";
import { previewOf } from "./stage";

const MAX_LOG_LINES = 200;
/** Gõ xong bao lâu thì tự biên dịch lại, như khi Unity thấy file script đổi. */
const RECOMPILE_MS = 800;
const REDRAW_MS = 100;
const KEY_LABELS: Record<string, string> = { KeyA: "A", KeyD: "D", KeyW: "W", KeyS: "S", Space: "Space" };
/** moved: đã đạt mục tiêu nhưng cảnh bị sửa nên chưa tính. */
type Phase = "edit" | "compiling" | "playing" | "won" | "lost" | "moved";
type Tab = "code" | "scene" | "game" | "hierarchy" | "inspector" | "project" | "console";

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
const scriptName = (code: string) => `${/class\s+(\w+)/.exec(code)?.[1] ?? "NewScript"}.cs`;
const sameField = (a: Omit<Edit, "value">, b: Omit<Edit, "value">) => a.id === b.id && a.component === b.component && a.field === b.field;

/** Hiện giá trị vừa sửa ngay, không chờ C# trả lời. */
function withEdit(s: Snapshot, e: Edit): Snapshot {
  if (e.component === "GameObject") return { ...s, objects: s.objects.map((o) => (o.id === e.id ? { ...o, active: e.value as boolean } : o)) };
  // Góc xoay kéo trong Scene là quaternion, còn Inspector hiện độ: chờ C# đổi giúp
  if (s.inspected?.id !== e.id || (e.field === "localEulerAngles" && (e.value as number[]).length === 4)) return s;
  const components = s.inspected.components.map((c) => (c.type !== e.component ? c
    : e.field === "enabled" ? { ...c, enabled: e.value as boolean }
    : { ...c, fields: c.fields.map((f) => (f.name === e.field ? { ...f, value: e.value } : f)) }));
  return { ...s, inspected: { ...s.inspected, components } };
}

export function Workshop() {
  const hydrated = useHydrated();
  const params = useSearchParams();
  const router = useRouter();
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

  if (!hydrated) return <h1 className="p-6 text-xl font-bold">Đang mở xưởng...</h1>;
  return (
    <Editor
      key={current.id}
      challenge={current}
      runtime={() => runtime.current!}
      status={status}
      onRetry={boot}
      onOpen={(id) => router.replace(`/workshop?c=${id}`, { scroll: false })}
      onNext={() => {
        const next = challenges[challenges.indexOf(current) + 1];
        router.push(next ? `/workshop?c=${next.id}` : "/profile");
      }}
    />
  );
}

type EditorProps = { challenge: Challenge; runtime: () => CsharpRuntime; status: RuntimeStatus; onRetry: () => void; onOpen: (id: string) => void; onNext: () => void };

function Editor({ challenge, runtime, status, onRetry, onOpen, onNext }: EditorProps) {
  const ready = status.state === "ready";
  const solved = useProgress((s) => s.challenges);
  const completeChallenge = useProgress((s) => s.completeChallenge);

  const [start, setStart] = useState(() => ({ code: readDraft(challenge), version: 0 }));
  const [script, setScript] = useState(() => scriptName(start.code));
  const [snapshot, setSnapshot] = useState<Snapshot>(() => previewOf(challenge.scene));
  const [selected, setSelected] = useState(() => challenge.scene.findIndex((o) => o.script) + 1);
  const [edits, setEdits] = useState<Edit[]>([]);
  const [diagnostics, setDiagnostics] = useState<Diagnostic[]>([]);
  const [lines, setLines] = useState<Entry[]>([]);
  const [phase, setPhaseState] = useState<Phase>("edit");
  const [paused, setPausedState] = useState(false);
  const [tab, setTab] = useState<Tab>("code");
  const [view, setView] = useState<"scene" | "game">("scene");
  const [hint, setHint] = useState(false);
  const [xp, setXp] = useState(0);
  const [split, setSplit] = useState({ code: 50, top: 66 });
  const [keys] = useState(() => new Set<string>());

  const game = useRef<GameHandle>(null);
  const scene = useRef<SceneHandle>(null);
  const editor = useRef<CodeHandle>(null);
  // Những thứ vòng lặp game cần đọc ngay, không chờ React vẽ lại
  const live = useRef({
    code: start.code, built: null as { code: string; ok: boolean } | null,
    edits: [] as Edit[], selected, phase: "edit" as Phase, paused: false, step: false, tampered: false,
    /** Số của lần chạy; số đổi thì lần cũ tự dừng. */
    run: 0, latest: snapshot, drawnAt: 0, before: { tab, view }, recompile: 0,
    sending: false, waiting: [] as Edit[],
  });

  const setPhase = (p: Phase) => { live.current.phase = p; setPhaseState(p); };
  const setPaused = (p: boolean) => { live.current.paused = p; setPausedState(p); };
  const changeEdits = (next: Edit[]) => { live.current.edits = next; setEdits(next); };
  const say = (more: Entry[]) => { if (more.length) setLines((old) => [...old, ...more].slice(-MAX_LOG_LINES)); };
  const open = (t: Tab) => { setTab(t); if (t === "scene" || t === "game") setView(t); };

  function apply(s: Snapshot, redraw: boolean) {
    live.current.latest = s;
    game.current?.show(s);
    scene.current?.show(s);
    say(s.logs);
    // Hierarchy và Inspector không cần vẽ lại đủ 60 lần mỗi giây
    if (redraw || performance.now() - live.current.drawnAt > REDRAW_MS) {
      live.current.drawnAt = performance.now();
      setSnapshot(s);
    }
  }

  /** Biên dịch nếu code đã đổi. Trả null khi lần chạy này đã bị thay thế. */
  async function build(run: number): Promise<boolean | null> {
    const { code } = live.current;
    if (live.current.built?.code === code) return live.current.built.ok;
    const result = await runtime().compile(code);
    if (run !== live.current.run) return null;
    live.current.built = { code, ok: result.ok };
    setDiagnostics(result.diagnostics);
    return result.ok;
  }

  function failed(error: unknown) {
    say([{ level: "error", text: error instanceof RuntimeHungError ? "Code chạy quá lâu hoặc gọi chính nó mãi không dừng, nên đã bị tắt. C# đang khởi động lại." : String(error) }]);
  }

  /** Đưa cảnh về trạng thái chưa Play, với script và các ô đã sửa mới nhất. */
  async function refresh() {
    const run = ++live.current.run;
    try {
      const ok = await build(run);
      if (ok === null) return;
      const s = await runtime().load(challenge.scene, live.current.edits, live.current.selected);
      if (run !== live.current.run) return;
      apply(s, true);
      if (ok && s.error) say([{ level: "error", text: explainRuntimeError(s.error) }]);
    } catch (error) {
      if (run === live.current.run) failed(error);
    }
  }

  // Bộ máy C# vừa sẵn sàng, kể cả sau khi khởi động lại vì code treo
  const onReady = useRef(refresh);
  useEffect(() => { onReady.current = refresh; });
  useEffect(() => {
    if (!ready) return;
    live.current.built = null;
    void onReady.current();
  }, [ready]);
  useEffect(() => {
    game.current?.show(live.current.latest);
    scene.current?.show(live.current.latest);
    const state = live.current;
    return () => { state.run++; window.clearTimeout(state.recompile); };
  }, []);

  function stop() {
    setPaused(false);
    setPhase("edit");
    setTab(live.current.before.tab);
    setView(live.current.before.view);
    void refresh();
  }

  async function start_() {
    const run = ++live.current.run;
    window.clearTimeout(live.current.recompile);
    setLines([]);
    setPaused(false);
    keys.clear();
    live.current.tampered = live.current.edits.some((e) => !isScriptEdit(e));
    setPhase("compiling");
    try {
      const ok = await build(run);
      if (ok === null) return;
      if (!ok) {
        setPhase("edit");
        say([{ level: "error", text: "Phải sửa hết lỗi biên dịch rồi mới Play được." }]);
        setTab("console");
        return;
      }
      let s = await runtime().load(challenge.scene, live.current.edits, live.current.selected);
      if (run !== live.current.run) return;
      live.current.before = { tab, view };
      setPhase("playing");
      open("game");
      requestAnimationFrame(() => game.current?.focus());
      let last = await new Promise<number>(requestAnimationFrame);
      if (run !== live.current.run) return;
      while (true) {
        const verdict = s.error ? "playing" : judge(challenge.goal, s);
        apply(s, live.current.paused || verdict !== "playing" || !!s.error);
        if (s.error) {
          say([{ level: "error", text: explainRuntimeError(s.error), detail: s.error.type }]);
          setPaused(true);
          setTab("console");
        }
        if (verdict !== "playing") {
          const result = verdict === "won" && live.current.tampered ? "moved" : verdict;
          setPhase(result);
          play(result === "won" ? "win" : "wrong");
          if (result === "won") setXp(completeChallenge(challenge.id));
          return;
        }
        let now: number;
        do {
          now = await new Promise<number>(requestAnimationFrame);
          if (run !== live.current.run) return;
          if (live.current.paused && !live.current.step) last = now;
        } while (live.current.paused && !live.current.step);
        const dt = live.current.step ? 0.02 : Math.min(0.05, Math.max(0.001, (now - last) / 1000));
        live.current.step = false;
        last = now;
        s = await runtime().step(dt, keys);
        if (run !== live.current.run) return;
      }
    } catch (error) {
      if (run !== live.current.run) return;
      setPhase("edit");
      setPaused(false);
      failed(error);
      setTab("console");
    }
  }

  function select(id: number) {
    live.current.selected = id;
    setSelected(id);
    if (ready) runtime().inspect(id).then((s) => { if (live.current.selected === id) apply(s, true); }, () => {});
  }

  // Chỉ sửa biến của chính script thì vẫn tính là giải thử thách
  const isScriptEdit = (e: Edit) => live.current.latest.inspected?.components.some((c) => c.script && c.type === e.component) ?? false;

  function edit(e: Edit) {
    if (!ready) return;
    if (live.current.phase === "edit") changeEdits([...live.current.edits.filter((x) => !sameField(x, e)), e]);
    else if (!isScriptEdit(e)) live.current.tampered = true;
    setSnapshot((s) => withEdit(s, e));
    // Kéo chuột sinh rất nhiều lần sửa: mỗi ô chỉ cần gửi giá trị mới nhất
    live.current.waiting = [...live.current.waiting.filter((x) => !sameField(x, e)), e];
    if (!live.current.sending) void flush();
  }
  async function flush() {
    live.current.sending = true;
    try {
      while (live.current.waiting.length) apply(await runtime().edit(live.current.waiting.shift()!), true);
    } catch { live.current.waiting = []; }
    live.current.sending = false;
  }

  function resetScene() {
    changeEdits([]);
    setPaused(false);
    setPhase("edit");
    open("scene");
    void refresh();
  }
  function resetAll() {
    window.clearTimeout(live.current.recompile);
    saveDraft(challenge.id, null);
    live.current.code = challenge.code;
    setScript(scriptName(challenge.code));
    setStart({ code: challenge.code, version: start.version + 1 });
    setLines([]);
    changeEdits([]);
    setPaused(false);
    setPhase("edit");
    if (ready) void refresh();
  }

  const inPlay = phase !== "edit" && phase !== "compiling";
  const object = snapshot.objects.find((o) => o.id === selected);
  const components = snapshot.inspected?.id === selected ? snapshot.inspected.components : undefined;
  const entries: Entry[] = [
    ...diagnostics.map((d): Entry => ({ level: d.severity, text: explainDiagnostic(d), detail: `Assets/Scripts/${script}(${d.line},${d.column}): ${d.severity} ${d.id}`, at: { line: d.line, from: d.from } })),
    ...lines,
  ];
  const errorCount = entries.filter((e) => e.level === "error").length;
  const mobileTabs: [Tab, string][] = [["code", "Script"], ["scene", "Scene"], ["game", "Game"], ["hierarchy", "Hierarchy"], ["inspector", "Inspector"], ["console", "Console"], ["project", "Project"]];
  const viewTabs = (["scene", "game"] as const).map((v) => (
    <button key={v} type="button" aria-pressed={view === v} onClick={() => setView(v)} className={`border-t-2 px-3 ${view === v ? "border-[#3a79bb] bg-u-panel" : "border-transparent text-u-dim hover:text-white"}`}>{v === "scene" ? "Scene" : "Game"}</button>
  ));
  const tool = "grid h-7 w-9 place-items-center max-lg:h-10 max-lg:w-12 disabled:opacity-40";

  return (
    <div className="flex h-full min-h-0 flex-col bg-u-bar text-u-text">
      <div className="flex items-center gap-3 bg-card px-3 py-2 text-ink lg:px-4">
        <Cubi hat={UNIT_HATS[challenge.unit - 1]} className="w-11 shrink-0 max-lg:hidden" />
        <div className="min-w-0 flex-1">
          <h1 className="text-lg leading-tight font-bold max-lg:text-base">{challenge.title}</h1>
          <p className="text-[15px] leading-snug max-lg:text-sm">{challenge.task}</p>
          {hint && <p className="mt-1 w-fit rounded-lg bg-fire-soft px-2.5 py-1 font-mono text-sm wrap-anywhere">{challenge.hint}</p>}
        </div>
        <button type="button" aria-expanded={hint} aria-label="Gợi ý" title="Gợi ý" onClick={() => setHint(!hint)} className="flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-1.5 rounded-xl px-2 font-bold text-brand-ink hover:bg-brand-soft"><Lightbulb size={20} /> <span className="max-lg:hidden">Gợi ý</span></button>
        <button type="button" aria-label="Làm lại từ đầu" title="Đưa code và cảnh về như lúc đầu" onClick={resetAll} className="flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-1.5 rounded-xl px-2 font-bold text-brand-ink hover:bg-brand-soft"><RotateCcw size={20} /> <span className="max-lg:hidden">Làm lại</span></button>
      </div>

      <div className="grid shrink-0 grid-cols-[1fr_auto_1fr] items-center gap-2 px-2 py-1 text-[13px]">
        <p role="status" className="truncate text-u-dim">
          {status.state === "loading" ? (status.progress < 1 ? `Đang tải máy chạy C#: ${Math.round(status.progress * 100)}%` : "Đang khởi động C#...") : phase === "compiling" ? "Đang biên dịch..." : ""}
        </p>
        <div role="group" aria-label="Điều khiển Play" className="flex overflow-hidden rounded-md bg-u-panel [&>button+button]:border-l [&>button+button]:border-u-bar">
          <button type="button" aria-pressed={inPlay} aria-label={inPlay ? "Dừng" : "Play"} title={inPlay ? "Dừng" : "Play"} disabled={!ready || phase === "compiling"} onClick={inPlay ? stop : start_} className={`${tool} ${inPlay ? "bg-[#3a79bb] text-white" : "hover:bg-white/10"}`}><Play size={17} fill="currentColor" /></button>
          <button type="button" aria-pressed={paused} aria-label="Pause" title="Pause" disabled={phase !== "playing"} onClick={() => { setPaused(!paused); setSnapshot(live.current.latest); }} className={`${tool} ${paused ? "bg-[#3a79bb] text-white" : "hover:bg-white/10"}`}><Pause size={17} fill="currentColor" /></button>
          <button type="button" aria-label="Step, chạy một khung hình" title="Step: chạy một khung hình" disabled={phase !== "playing"} onClick={() => { setPaused(true); live.current.step = true; }} className={`${tool} hover:bg-white/10`}><StepForward size={17} fill="currentColor" /></button>
        </div>
        <span />
      </div>

      {status.state === "failed" && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 bg-bad-soft px-4 py-2 font-bold text-bad-ink">
          Không tải được máy chạy C#. Kiểm tra kết nối mạng rồi thử lại. <Button tone="bad" onClick={onRetry}>Thử lại</Button>
        </div>
      )}

      <div className="flex shrink-0 overflow-x-auto bg-u-tab lg:hidden" role="group" aria-label="Chọn cửa sổ">
        {mobileTabs.map(([id, label]) => (
          <button key={id} type="button" aria-pressed={tab === id} onClick={() => open(id)} className={`min-h-11 shrink-0 border-t-2 px-3.5 text-[15px] ${tab === id ? "border-[#3a79bb] bg-u-panel" : "border-transparent text-u-dim"}`}>
            {label}{id === "console" && errorCount > 0 && <span className="ml-1.5 rounded-full bg-[#c9382f] px-1.5 text-xs text-white">{errorCount}</span>}
          </button>
        ))}
      </div>

      <div className="flex min-h-0 flex-1 gap-1 max-lg:flex-col lg:p-1 lg:pt-0">
        <div className={`flex min-h-0 min-w-0 flex-1 flex-col ${tab === "inspector" ? "max-lg:hidden" : ""}`}>
          <div className={`flex min-h-0 max-lg:flex-1 lg:h-(--top) ${tab === "project" || tab === "console" ? "max-lg:hidden" : ""}`} style={{ "--top": `${split.top}%` } as React.CSSProperties}>
            <Panel title="Hierarchy" hidden={tab !== "hierarchy"} className="max-lg:flex-1 lg:mr-1 lg:w-40 lg:shrink-0 xl:w-48">
              <Hierarchy sceneName={challenge.title} objects={snapshot.objects} selected={selected} onSelect={select} />
            </Panel>
            <div className={`flex min-w-0 flex-1 ${tab === "hierarchy" ? "max-lg:hidden" : ""}`} style={{ "--code": `${split.code}%` } as React.CSSProperties}>
              <Panel title={script} hidden={tab !== "code"} className="max-lg:flex-1 lg:w-(--code) lg:shrink-0">
                  <CodeEditor
                    key={start.version}
                    ref={editor}
                    initialCode={start.code}
                    diagnostics={diagnostics}
                    onChange={(c) => {
                      live.current.code = c;
                      setScript(scriptName(c));
                      saveDraft(challenge.id, c);
                      window.clearTimeout(live.current.recompile);
                      live.current.recompile = window.setTimeout(() => { if (live.current.phase === "edit" && ready) void refresh(); }, RECOMPILE_MS);
                    }}
                  />
              </Panel>
              <Splitter axis="x" label="Đổi độ rộng khung code" value={split.code} onChange={(code) => setSplit({ ...split, code })} />
              <Panel title="Scene và Game" tabs={viewTabs} hidden={tab !== "scene" && tab !== "game"} className={`relative flex-1 ${inPlay ? "ring-1 ring-[#3a79bb] ring-inset" : ""}`}>
                <div className={`size-full ${view === "scene" ? "" : "hidden"}`}><SceneView ref={scene} selected={selected} onSelect={select} onEdit={edit} /></div>
                <div className={`relative size-full ${view === "game" ? "" : "hidden"}`}>
                  <GameView ref={game} keys={keys} label={`Cửa sổ Game: ${challenge.title}`} />
                  {challenge.keys.length > 0 && phase === "playing" && (
                    <div className="absolute inset-x-0 bottom-2 flex justify-center gap-3 lg:hidden" role="group" aria-label="Phím điều khiển">
                      {challenge.keys.map((k) => (
                        <button
                          key={k}
                          type="button"
                          className="min-h-14 min-w-16 touch-none rounded-xl bg-[#4a4a4a] px-4 font-mono text-lg font-bold text-white select-none active:bg-[#3a79bb]"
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
                {(phase === "won" || phase === "lost" || phase === "moved") && (
                  <div role="status" className="absolute inset-0 grid place-items-center overflow-y-auto bg-black/55 p-3 lg:top-7">
                    <div className="w-full max-w-xs rounded-2xl bg-card p-5 text-center text-ink">
                      <Cubi hat={UNIT_HATS[challenge.unit - 1]} mood={phase === "lost" ? "sad" : phase === "won" ? "cheer" : "happy"} className="mx-auto w-20" />
                      <p className="mt-2 text-xl font-bold">{phase === "won" ? "Vượt thử thách!" : phase === "lost" ? "Hết giờ rồi" : "Chạy đúng rồi!"}</p>
                      <p className="mb-3 text-muted">{phase === "won" ? (xp ? `+${xp} XP` : "Bạn đã nhận XP cho thử thách này.") : phase === "lost" ? "Sửa code rồi Play lại nhé." : "Nhưng cảnh đã bị sửa. Đưa cảnh về gốc rồi Play lại để nhận XP."}</p>
                      {phase === "won" ? <Button className="w-full" onClick={onNext}>{challenge === challenges.at(-1) ? "Xem hồ sơ" : "Thử thách tiếp"}</Button>
                        : phase === "lost" ? <Button className="w-full" onClick={() => { live.current.before.tab = "code"; stop(); }}>Sửa code</Button>
                        : <Button className="w-full" onClick={resetScene}>Đưa cảnh về gốc</Button>}
                    </div>
                  </div>
                )}
              </Panel>
            </div>
          </div>
          <Splitter axis="y" label="Đổi chiều cao Project và Console" value={split.top} onChange={(top) => setSplit({ ...split, top })} />
          <div className={`flex min-h-0 flex-1 gap-1 ${tab === "project" || tab === "console" ? "" : "max-lg:hidden"}`}>
            <Panel title="Project" hidden={tab !== "project"} className="flex-1 lg:max-w-[42%]">
              <Project scenes={challenges} current={challenge} solved={solved} script={script} onOpenScene={onOpen} onOpenScript={() => { setTab("code"); editor.current?.goTo(0); }} />
            </Panel>
            <Panel title="Console" hidden={tab !== "console"} className="flex-1">
              <Console entries={entries} onClear={() => setLines([])} onOpen={(at) => { setTab("code"); requestAnimationFrame(() => editor.current?.goTo(at.from)); }} />
            </Panel>
          </div>
        </div>
        <Panel title="Inspector" hidden={tab !== "inspector"} className="max-lg:flex-1 lg:w-60 lg:shrink-0 xl:w-76">
          {/* key: đổi object thì bỏ các ô đang gõ dở */}
          <Inspector
            key={selected}
            object={object}
            components={components}
            objects={snapshot.objects}
            edits={edits}
            playing={inPlay}
            scriptMissing={ready && !!components && !!challenge.scene[selected - 1]?.script && !components.some((c) => c.script)}
            onEdit={edit}
            onRevert={(field) => { changeEdits(live.current.edits.filter((e) => !sameField(e, field))); void refresh(); }}
          />
        </Panel>
      </div>
    </div>
  );
}
