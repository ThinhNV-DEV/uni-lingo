"use client";

import { X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { Question } from "@/content/schema";
import { isComplete, isCorrect, solutionOf, type Answer } from "@/lib/check";
import { regenHearts, useProgress } from "@/lib/progress";
import { play } from "@/lib/sound";
import { Cubi, type Hat } from "../art/cubi";
import { Icon } from "../art/icon";
import { useStats } from "../shell";
import { Bar, Button, ButtonLink } from "../ui";
import { QuestionView } from "./question-view";

const KIND: Record<Question["type"], string> = {
  choice: "Chọn đáp án đúng",
  match: "Nối cặp",
  order: "Sắp xếp",
  blank: "Điền chỗ trống",
  bug: "Săn bug",
};

type Props = {
  questions: Question[];
  /** Bài mới thì sai mất tim, ôn tập thì không. */
  usesHearts: boolean;
  onCorrect?: (id: string) => void;
  /** Trả về XP nhận được. */
  onFinish: (score: number) => number;
  exitHref: string;
  onExit?: () => void;
  hat?: Hat;
  /** Hiện thêm ở màn hoàn thành, ví dụ lời mời sang xưởng. */
  after?: React.ReactNode;
};

export function Player({ questions, usesHearts, onCorrect, onFinish, exitHref, onExit, hat, after }: Props) {
  // Câu sai được đẩy xuống cuối hàng đợi để làm lại
  const [queue, setQueue] = useState(questions);
  const [index, setIndex] = useState(0);
  const [answer, setAnswer] = useState<Answer>(null);
  const [result, setResult] = useState<"right" | "wrong" | null>(null);
  const [missed, setMissed] = useState<string[]>([]);
  const [solved, setSolved] = useState(0);
  const [outcome, setOutcome] = useState<{ score: number; xp: number } | null>(null);
  const [outOfHearts, setOutOfHearts] = useState(false);
  const answerWrong = useProgress((s) => s.answerWrong);
  const { hearts, hydrated } = useStats();
  const dialog = useRef<HTMLDialogElement>(null);
  const root = useRef<HTMLDivElement>(null);
  const question = queue[index];
  const canCheck = isComplete(question, answer);

  function check() {
    if (isCorrect(question, answer)) {
      setResult("right");
      setSolved(solved + 1);
      onCorrect?.(question.id);
      play("correct");
    } else {
      setResult("wrong");
      if (!missed.includes(question.id)) setMissed([...missed, question.id]);
      setQueue([...queue, question]);
      answerWrong(question.id, usesHearts);
      play("wrong");
    }
  }

  function next() {
    if (usesHearts && result === "wrong" && regenHearts(useProgress.getState(), Date.now()).hearts === 0) {
      setOutOfHearts(true);
      return;
    }
    if (index + 1 === queue.length) {
      const score = Math.round(((questions.length - missed.length) / questions.length) * 100);
      setOutcome({ score, xp: onFinish(score) });
      play("win");
      return;
    }
    setIndex(index + 1);
    setAnswer(null);
    setResult(null);
    window.scrollTo(0, 0);
  }

  const primary = result ? next : canCheck ? check : null;
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (dialog.current?.open || outcome || outOfHearts || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      if (/^[1-9]$/.test(e.key) && !result) {
        root.current?.querySelector<HTMLButtonElement>(`[data-option="${e.key}"]`)?.click();
      } else if (e.key === "Enter" && primary && !(e.target as Element).closest?.("header")) {
        e.preventDefault();
        primary();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  if (outcome) {
    return (
      <Finish hat={hat} mood="cheer" title={outcome.score === 100 ? "Hoàn hảo!" : "Xong bài rồi!"}>
        <dl className="my-8 flex justify-center gap-4">
          <div className="w-36 rounded-2xl bg-brand-soft p-4 text-brand-ink"><dt className="font-bold">XP</dt><dd className="text-3xl font-bold">+{outcome.xp}</dd></div>
          <div className="w-36 rounded-2xl bg-good-soft p-4 text-good-ink"><dt className="font-bold">Đúng lần đầu</dt><dd className="text-3xl font-bold">{outcome.score}%</dd></div>
        </dl>
        <div className="space-y-3">{after}<ExitButton href={exitHref} onExit={onExit} tone={after ? "plain" : undefined}>Tiếp tục</ExitButton></div>
      </Finish>
    );
  }
  if (outOfHearts || (usesHearts && hydrated && hearts === 0 && !result)) {
    return (
      <Finish hat={hat} mood="sad" title="Hết tim rồi">
        <p className="mt-3 mb-8 text-muted">Ôn lại câu sai để nhận một tim, hoặc chờ: cứ 30 phút hồi một tim.</p>
        <div className="flex flex-col gap-3">
          <ButtonLink href="/practice">Ôn tập nhận tim</ButtonLink>
          <ButtonLink href="/learn" tone="plain">Về bản đồ</ButtonLink>
        </div>
      </Finish>
    );
  }

  return (
    <div ref={root} className="flex min-h-dvh flex-col">
      <header className="mx-auto flex w-full max-w-3xl items-center gap-4 px-4 py-5">
        <button type="button" aria-label="Thoát" className="grid size-11 shrink-0 place-items-center rounded-xl text-muted hover:text-ink" onClick={() => dialog.current?.showModal()}><X /></button>
        <Bar value={solved / questions.length} label="Tiến độ bài học" className="bg-good" />
        {usesHearts && <span className="flex items-center gap-1.5 font-bold text-bad-ink"><Icon name="heart" size={26} label="Tim" /> {hearts}</span>}
      </header>

      <main className="mx-auto w-full max-w-2xl flex-1 px-4 pt-2 pb-56">
        <div className="mb-7 flex items-end gap-3">
          <Cubi hat={hat} mood={result === "right" ? "cheer" : result === "wrong" ? "sad" : "happy"} className="w-20 shrink-0 sm:w-28" />
          <div className="relative min-w-0 flex-1 rounded-2xl border-2 border-line bg-card px-4 py-3">
            <svg viewBox="0 0 14 20" width="14" height="20" aria-hidden className="absolute bottom-5 -left-[13px]"><path d="M14 1 1 13l13 5" fill="var(--card)" stroke="var(--line)" strokeWidth="2" /></svg>
            <p className="text-sm font-semibold text-muted">{index >= questions.length ? "Làm lại câu sai" : KIND[question.type]}</p>
            <h1 className="text-xl leading-snug font-bold text-balance wrap-anywhere sm:text-2xl">{question.prompt}</h1>
          </div>
        </div>
        <QuestionView key={index} question={question} answer={answer} onAnswer={setAnswer} locked={result !== null} />
      </main>

      <footer className={`fixed inset-x-0 bottom-0 border-t-2 pb-[env(safe-area-inset-bottom)] ${result === "right" ? "animate-rise border-transparent bg-good-soft" : result === "wrong" ? "animate-rise border-transparent bg-bad-soft" : "border-line bg-card"}`}>
        <div className="mx-auto flex max-w-3xl flex-col gap-4 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:py-6">
          <div role="status" className="flex-1">
            {result && (
              <div className={`flex gap-3 ${result === "right" ? "text-good-ink" : "text-bad-ink"}`}>
                {result === "right" ? <Icon name="check" size={28} /> : <X strokeWidth={4} className="mt-0.5 shrink-0" />}
                <div>
                  <p className="text-lg font-bold">{result === "right" ? "Chính xác!" : `Đáp án đúng: ${solutionOf(question)}`}</p>
                  <p className="text-ink">{question.explain}</p>
                </div>
              </div>
            )}
          </div>
          <Button tone={result === "wrong" ? "bad" : result === "right" ? "good" : "brand"} disabled={!primary} onClick={() => primary?.()} className="sm:min-w-40">
            {result ? "Tiếp tục" : "Kiểm tra"}
          </Button>
        </div>
      </footer>

      <dialog ref={dialog} className="m-auto w-[min(24rem,calc(100%-2rem))] rounded-2xl bg-card p-6 text-center text-ink backdrop:bg-black/50">
        <Cubi mood="sad" className="mx-auto w-24" />
        <h2 className="mt-4 text-xl font-bold">Thoát bài học?</h2>
        <p className="mt-1 mb-6 text-muted">Tiến độ của bài này sẽ không được lưu.</p>
        <div className="flex flex-col gap-3">
          <Button onClick={() => dialog.current?.close()}>Học tiếp</Button>
          <ExitButton href={exitHref} onExit={onExit} tone="plain">Thoát</ExitButton>
        </div>
      </dialog>
    </div>
  );
}

function ExitButton({ href, onExit, tone, children }: { href: string; onExit?: () => void; tone?: "plain"; children: string }) {
  return onExit ? <Button tone={tone} className="w-full" onClick={onExit}>{children}</Button> : <ButtonLink href={href} tone={tone} className="w-full">{children}</ButtonLink>;
}

function Finish({ mood, hat, title, children }: { mood: "cheer" | "sad"; hat?: Hat; title: string; children: React.ReactNode }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center px-5 py-10 text-center">
      <Cubi mood={mood} hat={hat} className="mx-auto mb-6 w-48" />
      <h1 className="text-3xl font-bold">{title}</h1>
      {children}
    </main>
  );
}
