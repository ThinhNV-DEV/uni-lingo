"use client";

import { useState } from "react";
import { sameLine } from "@/lib/check";
import type { Question } from "@/content/schema";
import type { Answer } from "@/lib/check";
import { shuffle } from "@/lib/shuffle";
import { EditorArt } from "../art/editor-art";
import { CodeBlock, CodeLine, codeBox } from "./code-line";

type Props<T extends Question["type"]> = {
  question: Extract<Question, { type: T }>;
  answer: Answer;
  onAnswer: (answer: Answer) => void;
  /** Đã bấm kiểm tra, không cho sửa nữa. */
  locked: boolean;
};

const option = "min-w-0 wrap-anywhere rounded-2xl border-2 border-b-4 px-4 py-3 font-bold transition-transform active:translate-y-0.5";
const idle = "border-line bg-card hover:bg-brand-soft";
const picked = "border-brand bg-brand-soft text-brand-ink";
const right = "border-good bg-good-soft text-good-ink";
const wrong = "border-bad bg-bad-soft text-bad-ink";

function look(value: string, { answer, locked, question }: { answer: Answer; locked: boolean; question: { answer: string } }) {
  if (locked && value === question.answer) return right;
  if (value !== answer) return idle;
  return locked ? wrong : picked;
}

function Choice(props: Props<"choice">) {
  const { question, answer, onAnswer, locked } = props;
  return (
    <div className="space-y-5">
      {question.code && <CodeBlock code={question.code} />}
      {question.art && <EditorArt art={question.art} />}
      <div className="grid gap-3">
        {shuffle(question.options, question.id).map((o, i) => (
          <button key={o} type="button" disabled={locked} aria-pressed={answer === o} data-option={i + 1} onClick={() => onAnswer(o)} className={`${option} flex items-center gap-4 text-left ${look(o, props)}`}>
            <span aria-hidden className="grid size-8 shrink-0 place-items-center rounded-lg border-2 border-current text-sm opacity-60">{i + 1}</span>
            {o}
          </button>
        ))}
      </div>
    </div>
  );
}

function Blank(props: Props<"blank">) {
  const { question, answer, onAnswer, locked } = props;
  return (
    <div className="space-y-6">
      <pre className={codeBox}>
        {question.code.split("\n").map((line, i) => {
          const [before, after] = line.split("____");
          return (
            <div key={i} className="min-h-7">
              <CodeLine text={before} />
              {after !== undefined && (
                <>
                  <span className={`mx-0.5 inline-block min-w-16 rounded-md px-2 text-center font-bold ${answer ? "bg-white text-[#4b3cc4]" : "bg-white/15"}`}>{(answer as string) ?? "\u00a0"}</span>
                  <CodeLine text={after} />
                </>
              )}
            </div>
          );
        })}
      </pre>
      <div className="flex flex-wrap justify-center gap-3">
        {shuffle(question.options, question.id).map((o, i) => (
          <button key={o} type="button" disabled={locked} aria-pressed={answer === o} data-option={i + 1} onClick={() => onAnswer(o)} className={`${option} font-mono ${look(o, props)}`}>{o}</button>
        ))}
      </div>
    </div>
  );
}

function Order({ question, answer, onAnswer, locked }: Props<"order">) {
  const chosen = (answer as string[] | null) ?? [];
  return (
    <div className="space-y-6">
      <ol aria-label="Thứ tự của bạn" className="space-y-2">
        {question.lines.map((_, i) => (
          <li key={i} className="flex min-h-14 items-center gap-3">
            <span className="w-5 text-center font-bold text-muted">{i + 1}</span>
            {chosen[i] ? (
              <button type="button" disabled={locked} onClick={() => onAnswer(chosen.filter((c) => c !== chosen[i]))} aria-label={`Bỏ: ${chosen[i]}`} className={`${option} flex-1 text-left ${!locked ? picked : sameLine(chosen[i], question.lines[i]) ? right : wrong}`}>{question.mono ? <code className="font-mono text-sm whitespace-pre-wrap">{chosen[i].replaceAll("    ", "  ")}</code> : chosen[i]}</button>
            ) : (
              <span className="h-9 flex-1 rounded-2xl border-2 border-dashed border-line" />
            )}
          </li>
        ))}
      </ol>
      <div className="flex min-h-14 flex-wrap justify-center gap-3" aria-label="Các bước để chọn" role="group">
        {shuffle(question.lines, question.id).filter((l) => !chosen.includes(l)).map((l) => (
          <button key={l} type="button" onClick={() => onAnswer([...chosen, question.lines.find((x) => sameLine(x, l) && !chosen.includes(x))!])} className={`${option} ${idle}`}>{question.mono ? <code className="font-mono text-sm">{l.trim()}</code> : l}</button>
        ))}
      </div>
    </div>
  );
}

function Bug({ question, answer, onAnswer, locked }: Props<"bug">) {
  return (
    <div className="overflow-x-auto rounded-2xl bg-code py-3 font-mono text-[15px] text-[#eceaff]">
      {question.code.split("\n").map((line, i) => {
        const n = i + 1;
        const state = locked && n === question.answer ? "bg-[#0b6b52]" : n === answer ? (locked ? "bg-[#8c2f3a]" : "bg-[#4b3cc4]") : "hover:bg-white/10";
        return (
          <button key={n} type="button" disabled={locked} aria-pressed={answer === n} aria-label={`Dòng ${n}: ${line.trim()}`} onClick={() => onAnswer(n)} className={`flex min-h-11 w-full items-center gap-4 px-4 text-left whitespace-pre ${state}`}>
            <span className="w-5 text-right text-[#8f88b8]">{n}</span>
            <span><CodeLine text={line} /></span>
          </button>
        );
      })}
    </div>
  );
}

function Match({ question, answer, onAnswer }: Props<"match">) {
  const [left, setLeft] = useState<string | null>(null);
  const [rightPick, setRight] = useState<string | null>(null);
  const [matched, setMatched] = useState<string[]>(answer === "matched" ? question.pairs.map((p) => p[0]) : []);
  const [miss, setMiss] = useState(0);

  function pick(l: string | null, r: string | null) {
    if (l === null || r === null) {
      setLeft(l);
      setRight(r);
      return;
    }
    setLeft(null);
    setRight(null);
    if (question.pairs.some((p) => p[0] === l && p[1] === r)) {
      const next = [...matched, l];
      setMatched(next);
      if (next.length === question.pairs.length) onAnswer("matched");
    } else setMiss(miss + 1);
  }
  const cell = (selected: boolean, done: boolean) => `${option} min-h-16 w-full ${done ? right : selected ? picked : idle}`;
  return (
    <div>
      <div key={miss} className={`grid grid-cols-2 gap-3 ${miss ? "animate-shake" : ""}`}>
        <div className="space-y-3">
          {shuffle(question.pairs.map((p) => p[0]), question.id).map((l) => (
            <button key={l} type="button" disabled={matched.includes(l)} aria-pressed={left === l} onClick={() => pick(left === l ? null : l, rightPick)} className={cell(left === l, matched.includes(l))}>{l}</button>
          ))}
        </div>
        <div className="space-y-3">
          {shuffle(question.pairs, `${question.id}-r`).map(([l, r]) => (
            <button key={r} type="button" disabled={matched.includes(l)} aria-pressed={rightPick === r} onClick={() => pick(left, rightPick === r ? null : r)} className={`${cell(rightPick === r, matched.includes(l))} text-sm`}>{r}</button>
          ))}
        </div>
      </div>
      <p role="status" className="mt-3 min-h-6 text-center font-bold text-bad-ink">{miss > 0 && matched.length < question.pairs.length && "Cặp đó chưa khớp, thử cặp khác nhé."}</p>
    </div>
  );
}

export function QuestionView({ question, ...rest }: Omit<Props<never>, "question"> & { question: Question }) {
  switch (question.type) {
    case "choice": return <Choice question={question} {...rest} />;
    case "blank": return <Blank question={question} {...rest} />;
    case "order": return <Order question={question} {...rest} />;
    case "bug": return <Bug question={question} {...rest} />;
    case "match": return <Match question={question} {...rest} />;
  }
}
