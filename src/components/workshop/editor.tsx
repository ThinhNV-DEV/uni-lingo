"use client";

import { Boxes, Lightbulb, Redo2, RotateCcw, Undo2 } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { challenges, judge, type Challenge } from "@/content/challenges";
import { accountsEnabled, useAccount } from "@/lib/account";
import { explainDiagnostic, explainRuntimeError, RuntimeHungError, type CsharpRuntime, type Diagnostic, type Edit, type RuntimeStatus, type ScriptInfo, type Shape, type Snapshot } from "@/lib/csharp";
import { classNameOf, duplicateGame, keysIn, loadGame, refreshGames, saveGame, scriptTemplate, useGames, type ScriptFile } from "@/lib/games";
import { PressedKeys } from "@/lib/pressed-keys";
import { useProgress } from "@/lib/progress";
import { addComponent, create, deleteScript, duplicate, isScript, remove, removeComponent, renameScript, reparent, setField, withoutField, type SceneDoc } from "@/lib/scene-doc";
import { play } from "@/lib/sound";
import { Cubi, UNIT_HATS } from "../art/cubi";
import { Button } from "../ui";
import { CodeEditor, type CodeHandle } from "./code-editor";
import { Console, type Entry } from "./console";
import { AskDialog, type Ask } from "./dialog";
import { GameView, type GameHandle } from "./game-view";
import { Hierarchy } from "./hierarchy";
import { Inspector, NAME_INPUT } from "./inspector";
import { Panel, Splitter } from "./panel";
import { Project } from "./project";
import { SceneView, type SceneHandle } from "./scene-view";
import { previewOf } from "./stage";
import { UnityIcon } from "./unity-icon";

const MAX_LOG_LINES = 200;
const MAX_UNDO = 60;
const UNITY_NAMES = /^(MonoBehaviour|Object|Component|Behaviour|Collider|Renderer|Vector[23]|Quaternion|Color|Time|Debug|Physics|Random|Input|Keyboard|Mathf|Collision|Ray|Material|Space)$/;
/** Gõ xong bao lâu thì tự biên dịch lại, như khi Unity thấy file script đổi. */
const RECOMPILE_MS = 800;
const REDRAW_MS = 100;

/** moved: đã đạt mục tiêu nhưng cảnh bị sửa nên chưa tính. */
type Phase = "edit" | "compiling" | "playing" | "won" | "lost" | "moved";
type Tab = "code" | "scene" | "game" | "hierarchy" | "inspector" | "project" | "console";

/** Thứ đang mở trong Editor: một thử thách, hoặc một game tự làm khi không có `challenge`. */
export type Work = { id: string; name: string; files: ScriptFile[]; doc: SceneDoc; challenge?: Challenge; base?: SceneDoc };
type Saved = Pick<Work, "name" | "files" | "doc">;
type Props = {
  work: Work;
  runtime: () => CsharpRuntime;
  status: RuntimeStatus;
  onRetry: () => void;
  /** Trả false khi trình duyệt không lưu được. */
  onSave: (saved: Saved) => boolean;
  onOpenChallenge: (id: string) => void;
  onOpenGame: (id: string) => void;
  onNewGame: () => boolean;
  onDeleteGame: (id: string) => void;
  onNext: () => void;
};

const fileName = (f: ScriptFile) => `${classNameOf(f.code) ?? "NewScript"}.cs`;
const sameField = (a: Omit<Edit, "value">, b: Omit<Edit, "value">) => a.id === b.id && a.component === b.component && a.field === b.field;
const NOT_SAVED: Entry = { level: "warning", text: "Trình duyệt không cho lưu, có thể vì đã đầy. Tải lại trang sẽ mất phần vừa làm." };

/** Hiện giá trị vừa sửa ngay, không chờ C# trả lời. */
function withEdit(s: Snapshot, e: Edit): Snapshot {
  if (e.component === "GameObject") return { ...s, objects: s.objects.map((o) => (o.id === e.id ? { ...o, [e.field]: e.value } : o)) };
  // Góc xoay kéo trong Scene là quaternion, còn Inspector hiện độ: chờ C# đổi giúp
  if (s.inspected?.id !== e.id || (e.field === "localEulerAngles" && (e.value as number[]).length === 4)) return s;
  const components = s.inspected.components.map((c) => (c.type !== e.component ? c
    : e.field === "enabled" ? { ...c, enabled: e.value as boolean }
    : { ...c, fields: c.fields.map((f) => (f.name === e.field ? { ...f, value: e.value } : f)) }));
  return { ...s, inspected: { ...s.inspected, components } };
}

export function Editor({ work, runtime, status, onRetry, onSave, onOpenChallenge, onOpenGame, onNewGame, onDeleteGame, onNext }: Props) {
  const { challenge, base } = work;
  const ready = status.state === "ready";
  const solved = useProgress((s) => s.challenges);
  const completeChallenge = useProgress((s) => s.completeChallenge);
  const games = useGames((s) => s.games);
  const account = useAccount();

  const [name, setName] = useState(work.name);
  const [files, setFiles] = useState(work.files);
  const [fileId, setFileId] = useState(work.files[0]?.id);
  /** Tăng lên để khung code nạp lại nội dung. */
  const [version, setVersion] = useState(0);
  const [doc, setDocState] = useState(work.doc);
  const [undoable, setUndoable] = useState({ undo: false, redo: false });
  const [snapshot, setSnapshot] = useState<Snapshot>(() => previewOf(work.doc));
  const [selected, setSelected] = useState(() => work.doc.objects.find((o) => o.components.includes("*"))?.id ?? work.doc.objects.at(-1)?.id ?? 0);
  const [scripts, setScripts] = useState<ScriptInfo[]>([]);
  const [diagnostics, setDiagnostics] = useState<Diagnostic[]>([]);
  const [lines, setLines] = useState<Entry[]>([]);
  const [phase, setPhaseState] = useState<Phase>("edit");
  const [paused, setPausedState] = useState(false);
  const [tab, setTab] = useState<Tab>(challenge ? "code" : "scene");
  const [view, setView] = useState<"scene" | "game">("scene");
  const [hint, setHint] = useState(false);
  const [xp, setXp] = useState(0);
  const [ask, setAsk] = useState<Ask | null>(null);
  const [split, setSplit] = useState({ code: 50, top: 66 });
  const [keys] = useState(() => new PressedKeys());

  const game = useRef<GameHandle>(null);
  const scene = useRef<SceneHandle>(null);
  const editor = useRef<CodeHandle>(null);
  // Những thứ vòng lặp game cần đọc ngay, không chờ React vẽ lại
  const live = useRef({
    name: work.name, files: work.files, doc: work.doc, built: null as { key: string; ok: boolean } | null,
    past: [] as SceneDoc[], future: [] as SceneDoc[], lastEdit: { field: "", at: 0 },
    selected, phase: "edit" as Phase, paused: false, step: false, tampered: false, saveFailed: false,
    /** Số của lần chạy; số đổi thì lần cũ tự dừng. */
    run: 0, latest: snapshot, drawnAt: 0, before: { tab, view }, recompile: 0,
    sending: false, waiting: [] as Edit[],
  });

  const setPhase = (p: Phase) => { live.current.phase = p; setPhaseState(p); };
  const setPaused = (p: boolean) => { live.current.paused = p; setPausedState(p); };
  const say = (more: Entry[]) => { if (more.length) setLines((old) => [...old, ...more].slice(-MAX_LOG_LINES)); };
  const open = (t: Tab) => { setTab(t); if (t === "scene" || t === "game") setView(t); };

  // ---- Lưu, hoàn tác ----

  function save() {
    const kept = onSave(live.current);
    if (!kept && !live.current.saveFailed) say([NOT_SAVED]);
    live.current.saveFailed = !kept;
  }
  function putFiles(next: ScriptFile[]) {
    live.current.files = next;
    setFiles(next);
    save();
  }
  function putDoc(next: SceneDoc) {
    live.current.doc = next;
    setDocState(next);
    setUndoable({ undo: live.current.past.length > 0, redo: live.current.future.length > 0 });
    save();
  }
  /** `field`: tên ô đang sửa, để cả một lần kéo chuột chỉ là một bước hoàn tác. */
  function changeDoc(next: SceneDoc, field = "") {
    const l = live.current;
    if (next === l.doc) return;
    const now = Date.now();
    if (!field || field !== l.lastEdit.field || now - l.lastEdit.at > 1000) l.past = [...l.past, l.doc].slice(-MAX_UNDO);
    l.lastEdit = { field, at: now };
    l.future = [];
    putDoc(next);
  }
  function travel(from: "past" | "future") {
    const l = live.current;
    const target = l[from].at(-1);
    if (!target || locked) return;
    const to = from === "past" ? "future" : "past";
    l[from] = l[from].slice(0, -1);
    l[to] = [...l[to], l.doc];
    l.lastEdit = { field: "", at: 0 };
    putDoc(target);
    if (!target.objects.some((o) => o.id === l.selected)) choose(0);
    void refresh();
  }
  /** Thêm, bớt, sắp lại object hoặc component: dựng lại cả cảnh. */
  function restructure(next: SceneDoc, select?: number) {
    changeDoc(next);
    if (select !== undefined) choose(select);
    void refresh();
  }

  // ---- Biên dịch và chạy ----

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
    const code = live.current.files.map((f) => f.code);
    const key = JSON.stringify(code);
    if (live.current.built?.key === key) return live.current.built.ok;
    const result = await runtime().compile(code);
    if (run !== live.current.run) return null;
    live.current.built = { key, ok: result.ok };
    setDiagnostics(result.diagnostics);
    if (result.ok) {
      setScripts(result.scripts);
      if (!challenge) followRenames(result.scripts);
    }
    return result.ok;
  }

  /** Đổi tên class thì script vẫn gắn ở object cũ, vì Unity nhớ theo file. */
  function followRenames(found: ScriptInfo[]) {
    const l = live.current;
    const next = l.files.map((f, i): ScriptFile => {
      const type = found.find((s) => s.file === i)?.type;
      if (!type || type === f.type) return f;
      if (f.type && !found.some((s) => s.type === f.type)) {
        const from = f.type;
        l.past = l.past.map((d) => renameScript(d, from, type));
        l.future = l.future.map((d) => renameScript(d, from, type));
        putDoc(renameScript(l.doc, from, type));
      }
      return { ...f, type };
    });
    if (next.some((f, i) => f !== l.files[i])) putFiles(next);
  }

  function failed(error: unknown) {
    say([{ level: "error", text: error instanceof RuntimeHungError ? "Code chạy quá lâu hoặc gọi chính nó mãi không dừng, nên đã bị tắt. C# đang khởi động lại." : String(error) }]);
  }
  const load = () => runtime().load({ ...live.current.doc, inspect: live.current.selected, free: !challenge });

  /** Đưa cảnh về trạng thái chưa Play, với script và các ô đã sửa mới nhất. */
  async function refresh() {
    const run = ++live.current.run;
    live.current.waiting = [];
    if (!ready) return apply(previewOf(live.current.doc), true);
    try {
      const ok = await build(run);
      if (ok === null) return;
      const s = await load();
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

  // Chờ cửa sổ Game hiện ra rồi mới nhận phím được
  useEffect(() => { if (phase === "playing") game.current?.focus(); }, [phase]);

  function stop() {
    setPaused(false);
    setPhase("edit");
    setTab(live.current.before.tab);
    setView(live.current.before.view);
    if (!live.current.doc.objects.some((o) => o.id === live.current.selected)) choose(0);
    void refresh();
  }

  async function start() {
    const run = ++live.current.run;
    window.clearTimeout(live.current.recompile);
    setLines([]);
    setPaused(false);
    keys.clear();
    live.current.waiting = [];
    // Chỉ sửa biến của chính script thì vẫn tính là giải thử thách
    live.current.tampered = live.current.doc.objects !== base?.objects || live.current.doc.edits.some((e) => !isScript(e.component));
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
      let s = await load();
      if (run !== live.current.run) return;
      live.current.before = { tab, view };
      setPhase("playing");
      open("game");
      let last = await new Promise<number>(requestAnimationFrame);
      if (run !== live.current.run) return;
      while (true) {
        const verdict = s.error || !challenge ? "playing" : judge(challenge.goal, s);
        apply(s, live.current.paused || verdict !== "playing" || !!s.error);
        if (s.error) {
          say([{ level: "error", text: explainRuntimeError(s.error), detail: s.error.type }]);
          setPaused(true);
          setTab("console");
        }
        if (challenge && verdict !== "playing") {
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
        s = await runtime().step(dt, keys.take());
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

  // ---- Sửa cảnh ----

  function choose(id: number) {
    live.current.selected = id;
    setSelected(id);
  }
  function select(id: number) {
    choose(id);
    if (ready) runtime().inspect(id).then((s) => { if (live.current.selected === id) apply(s, true); }, () => {});
  }
  function edit(e: Edit) {
    if (!ready) return;
    if (live.current.phase === "edit") changeDoc(setField(live.current.doc, e), `${e.id}.${e.component}.${e.field}`);
    else if (!isScript(e.component)) live.current.tampered = true;
    setSnapshot((s) => withEdit(s, e));
    // Kéo chuột sinh rất nhiều lần sửa: mỗi ô chỉ cần gửi giá trị mới nhất
    live.current.waiting = [...live.current.waiting.filter((x) => !sameField(x, e)), e];
    if (!live.current.sending) void flush();
  }
  async function flush() {
    live.current.sending = true;
    try {
      while (live.current.waiting.length) {
        const run = live.current.run;
        const s = await runtime().edit(live.current.waiting.shift()!);
        // Cảnh đang được dựng lại: kết quả này đã cũ
        if (run === live.current.run) apply(s, true);
      }
    } catch { live.current.waiting = []; }
    live.current.sending = false;
  }
  function make(shape: Shape, parent?: number) {
    const made = create(live.current.doc, shape, parent);
    restructure(made.doc, made.id);
  }
  function copy(id: number) {
    if (!live.current.doc.objects.some((o) => o.id === id)) return;
    const made = duplicate(live.current.doc, id);
    restructure(made.doc, made.id);
  }
  const rename = (id: number) => { if (id !== live.current.selected) select(id); setTab("inspector"); requestAnimationFrame(() => (document.getElementById(NAME_INPUT) as HTMLInputElement | null)?.select()); };

  function shortcuts(e: React.KeyboardEvent) {
    if (locked || (e.target as HTMLElement).closest("input, select, textarea, .cm-editor, dialog")) return;
    const mod = e.ctrlKey || e.metaKey;
    const key = e.key.toLowerCase();
    const act = mod && key === "z" ? () => travel(e.shiftKey ? "future" : "past")
      : mod && key === "y" ? () => travel("future")
      : !selected ? undefined
      : mod && key === "d" ? () => copy(selected)
      : e.key === "Delete" || (e.key === "Backspace" && e.metaKey) ? () => restructure(remove(live.current.doc, selected), 0)
      : e.key === "F2" ? () => rename(selected) : undefined;
    if (act) { e.preventDefault(); act(); }
  }

  function resetScene() {
    changeDoc(base!);
    setPaused(false);
    setPhase("edit");
    open("scene");
    void refresh();
  }
  function resetAll() {
    window.clearTimeout(live.current.recompile);
    putFiles([{ id: 1, code: challenge!.code }]);
    setVersion(version + 1);
    setLines([]);
    changeDoc(base!);
    choose(base!.objects.find((o) => o.components.includes("*"))?.id ?? 0);
    setPaused(false);
    setPhase("edit");
    void refresh();
  }

  // ---- Script ----

  /** Lấy phần chữ dùng được làm tên class trong tên object. */
  const suggest = (text: string) => {
    const plain = text.normalize("NFD").replace(/đ/gi, "d").replace(/\W/g, "").replace(/^\d+/, "");
    const stem = plain ? plain[0].toUpperCase() + plain.slice(1) : "New";
    let free = `${stem}Script`;
    for (let i = 2; live.current.files.some((f) => classNameOf(f.code) === free); i++) free = `${stem}Script${i}`;
    return free;
  };
  const checkClass = (v: string) => (!/^[A-Za-z_]\w*$/.test(v) ? "Chỉ dùng chữ không dấu, số và dấu gạch dưới, không bắt đầu bằng số."
    : live.current.files.some((f) => classNameOf(f.code) === v) ? "Đã có script tên này."
    : !isScript(v) || UNITY_NAMES.test(v) ? "Unity đã dùng tên này, hãy chọn tên khác." : undefined);
  const askScript = (attachTo?: number) => setAsk({
    title: "Script mới", confirm: "Tạo",
    text: attachTo ? "Script sẽ được gắn luôn vào object đang chọn." : undefined,
    input: {
      label: "Tên class", initial: suggest(snapshot.objects.find((o) => o.id === attachTo)?.name ?? "New"),
      check: checkClass,
    },
    onConfirm: (type) => {
      const id = Math.max(0, ...live.current.files.map((f) => f.id)) + 1;
      putFiles([...live.current.files, { id, type, code: scriptTemplate(type) }]);
      setFileId(id);
      setTab("code");
      if (attachTo) changeDoc(addComponent(live.current.doc, attachTo, type));
      void refresh();
    },
  });
  const askRenameScript = (id: number) => {
    const old = classNameOf(live.current.files.find((f) => f.id === id)?.code ?? "");
    if (!old) return say([{ level: "error", text: "Script này chưa có class nên chưa đổi tên được." }]);
    setAsk({
      title: `Đổi tên ${old}.cs`, text: "Tên class trong mọi script được đổi theo.", confirm: "Đổi tên",
      input: { label: "Tên class", initial: old, check: (v) => (v === old ? undefined : checkClass(v)) },
      onConfirm: (type) => {
        if (type === old) return;
        const word = new RegExp(`\\b${old}\\b`, "g");
        putFiles(live.current.files.map((f) => ({ ...f, code: f.code.replace(word, type) })));
        setVersion((v) => v + 1);
        void refresh();
      },
    });
  };
  const attachScript = (id: number) => {
    const type = classNameOf(live.current.files.find((f) => f.id === id)?.code ?? "");
    if (type && live.current.selected) restructure(addComponent(live.current.doc, live.current.selected, type));
  };
  const askDeleteScript = (id: number) => {
    const target = live.current.files.find((f) => f.id === id);
    if (target) setAsk({
      title: `Xóa ${fileName(target)}?`, text: "Script cũng bị gỡ khỏi mọi object. Không hoàn tác được.", confirm: "Xóa", danger: true,
      onConfirm: () => {
        const l = live.current;
        const type = classNameOf(target.code);
        const rest = l.files.filter((f) => f !== target);
        putFiles(rest);
        if (fileId === id) setFileId(rest[0]?.id);
        for (const t of new Set([type, target.type])) if (t) changeDoc(deleteScript(l.doc, t));
        void refresh();
      },
    });
  };

  // ---- Các game trong Project ----

  function setGameName(next: string) {
    setName(next);
    live.current.name = next.trim() || "Game chưa đặt tên";
    save();
    refreshGames();
  }
  const nameOfGame = (id: string) => (id === work.id ? live.current.name : games.find((g) => g.id === id)?.name ?? "game");
  const askRenameGame = (id: string) => setAsk({
    title: "Đổi tên game", confirm: "Đổi tên",
    input: { label: "Tên game", initial: nameOfGame(id), check: (v) => (!v ? "Hãy nhập tên." : v.length > 40 ? "Tên dài tối đa 40 chữ." : undefined) },
    onConfirm: (next) => {
      if (id === work.id) return setGameName(next);
      const other = loadGame(id);
      if (other && !saveGame({ ...other, name: next })) say([NOT_SAVED]);
      refreshGames();
    },
  });
  const askDeleteGame = (id: string) => setAsk({
    title: `Xóa ${nameOfGame(id)}?`, confirm: "Xóa", danger: true,
    text: account.user ? "Cả cảnh và script của game này sẽ mất hẳn, trên máy này và trên tài khoản." : "Cả cảnh và script của game này sẽ mất hẳn.",
    onConfirm: () => onDeleteGame(id),
  });

  const inPlay = phase !== "edit" && phase !== "compiling";
  const locked = !ready || phase !== "edit";
  const file = files.find((f) => f.id === fileId);
  const fileAt = files.findIndex((f) => f.id === fileId);
  const openFile = (id: number, at = 0) => {
    setFileId(id);
    setTab("code");
    // Khung code của file vừa chọn cần một nhịp để hiện ra
    requestAnimationFrame(() => requestAnimationFrame(() => editor.current?.goTo(at)));
  };

  const object = snapshot.objects.find((o) => o.id === selected);
  const components = snapshot.inspected?.id === selected ? snapshot.inspected.components : undefined;
  const expected = doc.objects.find((o) => o.id === selected)?.components.filter(isScript) ?? [];
  const missing = !ready || !components || inPlay ? [] : expected.filter((c) => (c === "*" ? !components.some((x) => x.script) : !components.some((x) => x.type === c)));
  const entries: Entry[] = [
    ...diagnostics.map((d): Entry => {
      const from = files[d.file] ?? files[0];
      return { level: d.severity, text: explainDiagnostic(d), detail: `Assets/Scripts/${from ? fileName(from) : "?"}(${d.line},${d.column}): ${d.severity} ${d.id}`, at: { line: d.line, from: d.from, file: from?.id ?? 0 } };
    }),
    ...lines,
  ];
  const errorCount = entries.filter((e) => e.level === "error").length;
  const gameKeys = keysIn(files.map((f) => f.code).join("\n"));
  const touchKeys = challenge ? challenge.keys.map((id) => ({ id, label: id.replace("Key", "") })) : gameKeys;
  const mobileTabs: [Tab, string][] = [["code", "Script"], ["scene", "Scene"], ["game", "Game"], ["hierarchy", "Hierarchy"], ["inspector", "Inspector"], ["console", "Console"], ["project", "Project"]];
  const tabLook = (on: boolean) => `flex shrink-0 items-center gap-1.5 border-t-2 px-2.5 ${on ? "border-[#3a79bb] bg-u-panel" : "border-transparent text-u-dim hover:text-white"}`;
  const viewTabs = (["scene", "game"] as const).map((v) => (
    <button key={v} type="button" aria-pressed={view === v} onClick={() => setView(v)} className={tabLook(view === v)}><UnityIcon name={v === "scene" ? "sceneView" : "gameView"} size={14} />{v === "scene" ? "Scene" : "Game"}</button>
  ));
  const fileTabs = files.length > 1 && files.map((f) => <button key={f.id} type="button" aria-pressed={f.id === fileId} onClick={() => setFileId(f.id)} className={tabLook(f.id === fileId)}><UnityIcon name="script" size={14} />{fileName(f)}</button>);
  const tool = "grid h-7 w-9 place-items-center max-lg:h-10 max-lg:w-12 disabled:opacity-40";
  const topButton = "flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-1.5 rounded-xl px-2 font-bold text-brand-ink hover:bg-brand-soft";
  const startGame = () => { if (!onNewGame()) say([NOT_SAVED]); };

  return (
    <div className="flex h-full min-h-0 flex-col bg-u-bar text-u-text" onKeyDown={shortcuts} onContextMenu={(e) => { if (!(e.target as HTMLElement).closest("input, textarea, .cm-editor")) e.preventDefault(); }}>
      <div className="flex items-center gap-3 bg-card px-3 py-2 text-ink max-lg:gap-1 lg:px-4">
        <Cubi hat={challenge ? UNIT_HATS[challenge.unit - 1] : undefined} className="w-11 shrink-0 max-lg:hidden" />
        <div className="min-w-0 flex-1">
          {challenge ? (
            <>
              <h1 className="text-lg leading-tight font-bold max-lg:text-base">{challenge.title}</h1>
              <p className="text-[15px] leading-snug max-lg:text-sm">{challenge.task}</p>
              {hint && <p className="mt-1 w-fit rounded-lg bg-fire-soft px-2.5 py-1 font-mono text-sm wrap-anywhere">{challenge.hint}</p>}
            </>
          ) : (
            <>
              <h1><input aria-label="Tên game" value={name} maxLength={40} onChange={(e) => setGameName(e.target.value)} className="-ml-1.5 w-full max-w-sm rounded-lg border-2 border-transparent bg-transparent px-1 text-lg leading-tight font-bold outline-none hover:border-line focus:border-brand max-lg:text-base" /></h1>
              <p className="text-[15px] leading-snug text-muted max-lg:text-sm">
                {!account.user ? <>Tự lưu trong trình duyệt này.{accountsEnabled && account.ready && <> <Link href="/account" className="font-bold text-brand-ink underline">Đăng nhập</Link> để giữ cả trên tài khoản.</>}</>
                  : account.games === "saved" ? "Đã lưu lên tài khoản." : account.games === "saving" ? "Đang lưu lên tài khoản..." : "Chưa lưu được lên tài khoản, nhưng vẫn còn trong trình duyệt này."}
              </p>
            </>
          )}
        </div>
        <button type="button" aria-label="Scene tự do" title="Mở game tự làm gần nhất, hoặc tạo game mới" hidden={!challenge} onClick={() => (games[0] ? onOpenGame(games[0].id) : startGame())} className={topButton}><Boxes size={20} /> <span className="max-lg:hidden">Scene tự do</span></button>
        {challenge && <button type="button" aria-expanded={hint} aria-label="Gợi ý" title="Gợi ý" onClick={() => setHint(!hint)} className={topButton}><Lightbulb size={20} /> <span className="max-lg:hidden">Gợi ý</span></button>}
        {challenge && <button type="button" aria-label="Làm lại từ đầu" title="Đưa code và cảnh về như lúc đầu" onClick={resetAll} className={topButton}><RotateCcw size={20} /> <span className="max-lg:hidden">Làm lại</span></button>}
      </div>

      <div className="grid shrink-0 grid-cols-[1fr_auto_1fr] items-center gap-2 px-2 py-1 text-[13px]">
        <div className="flex min-w-0 items-center gap-2">
          <div className="flex shrink-0 overflow-hidden rounded-md bg-u-panel">
            <button type="button" aria-label="Hoàn tác" title="Hoàn tác thay đổi trong cảnh (Ctrl+Z)" disabled={locked || !undoable.undo} onClick={() => travel("past")} className={`${tool} hover:bg-white/10 max-lg:w-10`}><Undo2 size={16} /></button>
            <button type="button" aria-label="Làm lại bước vừa hoàn tác" title="Làm lại (Ctrl+Y)" disabled={locked || !undoable.redo} onClick={() => travel("future")} className={`${tool} hover:bg-white/10 max-lg:w-10`}><Redo2 size={16} /></button>
          </div>
          <p role="status" className="truncate text-u-dim max-sm:sr-only">
            {status.state === "loading" ? (status.progress < 1 ? `Đang tải máy chạy C#: ${Math.round(status.progress * 100)}%` : "Đang khởi động C#...") : phase === "compiling" ? "Đang biên dịch..." : ""}
          </p>
        </div>
        <div role="group" aria-label="Điều khiển Play" className="flex overflow-hidden rounded-md bg-u-panel [&>button+button]:border-l [&>button+button]:border-u-bar">
          <button type="button" aria-pressed={inPlay} aria-label={inPlay ? "Dừng" : "Play"} title={inPlay ? "Dừng" : "Play"} disabled={!ready || phase === "compiling"} onClick={inPlay ? stop : start} className={`${tool} ${inPlay ? "bg-[#3a79bb] text-white" : "hover:bg-white/10"}`}><UnityIcon name="play" size={18} className={inPlay ? "brightness-150" : ""} /></button>
          <button type="button" aria-pressed={paused} aria-label="Pause" title="Pause" disabled={phase !== "playing"} onClick={() => { setPaused(!paused); setSnapshot(live.current.latest); }} className={`${tool} ${paused ? "bg-[#3a79bb] text-white" : "hover:bg-white/10"}`}><UnityIcon name="pause" size={18} className={paused ? "brightness-150" : ""} /></button>
          <button type="button" aria-label="Step, chạy một khung hình" title="Step: chạy một khung hình" disabled={phase !== "playing"} onClick={() => { setPaused(true); live.current.step = true; }} className={`${tool} hover:bg-white/10`}><UnityIcon name="step" size={18} /></button>
        </div>
        <span className="truncate text-right text-u-dim sm:hidden">{status.state === "loading" ? `C# ${Math.round(status.progress * 100)}%` : ""}</span>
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
            <Panel title="Hierarchy" icon="hierarchy" hidden={tab !== "hierarchy"} className="max-lg:flex-1 lg:mr-1 lg:w-40 lg:shrink-0 xl:w-48">
              <Hierarchy
                sceneName={name} objects={snapshot.objects} selected={selected} onSelect={select} locked={locked}
                onCreate={make} onDuplicate={copy} onRename={rename}
                onDelete={(id) => restructure(remove(live.current.doc, id), 0)}
                onReparent={(id, parent) => restructure(reparent(live.current.doc, id, parent))}
              />
            </Panel>
            <div className={`flex min-w-0 flex-1 ${tab === "hierarchy" ? "max-lg:hidden" : ""}`} style={{ "--code": `${split.code}%` } as React.CSSProperties}>
              <Panel title={file ? fileName(file) : "Script"} icon="script" tabs={fileTabs || undefined} hidden={tab !== "code"} className="max-lg:flex-1 lg:w-(--code) lg:shrink-0">
                {files.length > 1 && <div className="flex h-10 overflow-x-auto bg-u-tab text-[14px] lg:hidden">{fileTabs}</div>}
                {file ? (
                  <div className={files.length > 1 ? "h-full max-lg:h-[calc(100%-2.5rem)]" : "h-full"}>
                    <CodeEditor
                      key={`${file.id}.${version}`}
                      ref={editor}
                      initialCode={file.code}
                      diagnostics={diagnostics.filter((d) => d.file === fileAt)}
                      onChange={(code) => {
                        putFiles(live.current.files.map((f) => (f.id === file.id ? { ...f, code } : f)));
                        window.clearTimeout(live.current.recompile);
                        live.current.recompile = window.setTimeout(() => { if (live.current.phase === "edit") void onReady.current(); }, RECOMPILE_MS);
                      }}
                    />
                  </div>
                ) : (
                  <div className="grid h-full place-items-center p-6 text-center text-[15px] text-u-dim">
                    <div>
                      <p className="mb-3">Chọn một object, bấm Add Component để thêm vật lý, hoặc viết script để điều khiển nó.</p>
                      <Button onClick={() => askScript(object?.shape === "camera" || object?.name === "Ground" ? undefined : object?.id)} disabled={locked}><UnityIcon name="script" size={20} />Tạo script</Button>
                    </div>
                  </div>
                )}
              </Panel>
              <Splitter axis="x" label="Đổi độ rộng khung code" value={split.code} onChange={(code) => setSplit({ ...split, code })} />
              <Panel title="Scene và Game" tabs={viewTabs} hidden={tab !== "scene" && tab !== "game"} className={`relative flex-1 ${inPlay ? "ring-1 ring-[#3a79bb] ring-inset" : ""}`}>
                <div className={`size-full ${view === "scene" ? "" : "hidden"}`}><SceneView ref={scene} selected={selected} onSelect={select} onEdit={edit} /></div>
                <div className={`relative size-full ${view === "game" ? "" : "hidden"}`}>
                  <GameView ref={game} keys={keys} label={`Cửa sổ Game: ${name}`} />
                  {touchKeys.length > 0 && phase === "playing" && (
                    <div className="absolute inset-x-0 bottom-2 flex flex-wrap justify-center gap-3 lg:hidden" role="group" aria-label="Phím điều khiển">
                      {touchKeys.map((k) => (
                        <button
                          key={k.id}
                          type="button"
                          className="min-h-14 min-w-16 touch-none rounded-xl bg-[#4a4a4a] px-4 font-mono text-lg font-bold text-white select-none active:bg-[#3a79bb]"
                          onPointerDown={(e) => { e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId); keys.press(k.id); }}
                          onPointerUp={() => keys.release(k.id)}
                          onPointerCancel={() => keys.release(k.id)}
                          onContextMenu={(e) => e.preventDefault()}
                        >
                          {k.label}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
                {challenge && (phase === "won" || phase === "lost" || phase === "moved") && (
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
            <Panel title="Project" icon="project" hidden={tab !== "project"} className="flex-1 lg:max-w-[42%]">
              <Project
                challenges={challenges} solved={solved} games={games} current={work.id}
                onOpenChallenge={onOpenChallenge} onOpenGame={onOpenGame} onNewGame={startGame}
                onRenameGame={askRenameGame} onDeleteGame={askDeleteGame} onDuplicateGame={(id) => { if (!duplicateGame(id)) say([NOT_SAVED]); }}
                onResetChallenge={resetAll}
                scripts={files.map((f) => ({ id: f.id, name: fileName(f) }))} script={fileId} onOpenScript={openFile}
                onNewScript={challenge || locked ? undefined : () => askScript()}
                onRenameScript={challenge || locked ? undefined : askRenameScript}
                onAttachScript={challenge || locked ? undefined : attachScript}
                onDeleteScript={challenge || locked ? undefined : askDeleteScript}
                target={object?.name}
              />
            </Panel>
            <Panel title="Console" icon="console" hidden={tab !== "console"} className="flex-1">
              <Console entries={entries} onClear={() => setLines([])} onOpen={(at) => openFile(at.file, at.from)} />
            </Panel>
          </div>
        </div>
        <Panel title="Inspector" icon="inspector" hidden={tab !== "inspector"} className="max-lg:flex-1 lg:w-60 lg:shrink-0 xl:w-76">
          {/* key: đổi object thì bỏ các ô đang gõ dở */}
          <Inspector
            key={selected}
            object={object}
            components={components}
            objects={snapshot.objects}
            edits={doc.edits}
            revertible={!!challenge}
            playing={inPlay}
            missing={missing}
            scripts={scripts.map((s) => s.type)}
            onEdit={edit}
            onRevert={(field) => restructure({ ...live.current.doc, edits: withoutField(live.current.doc.edits, field) })}
            onReparent={(id, parent) => restructure(reparent(live.current.doc, id, parent))}
            onAdd={(component) => restructure(addComponent(live.current.doc, selected, component))}
            onNewScript={challenge ? undefined : () => askScript(selected)}
            onRemove={(component) => restructure(removeComponent(live.current.doc, selected, component, scripts.map((s) => s.type)))}
          />
        </Panel>
      </div>
      {ask && <AskDialog ask={ask} onClose={() => setAsk(null)} />}
    </div>
  );
}
