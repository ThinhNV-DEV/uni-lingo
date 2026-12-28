"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "../ui";

export type Ask = {
  title: string;
  text?: string;
  confirm: string;
  danger?: boolean;
  /** Có mục này thì hỏi thêm một dòng chữ; `check` trả về lời báo khi chưa hợp lệ. */
  input?: { label: string; initial: string; check: (value: string) => string | undefined };
  onConfirm: (value: string) => void;
};

export function AskDialog({ ask, onClose }: { ask: Ask; onClose: () => void }) {
  const box = useRef<HTMLDialogElement>(null);
  const [value, setValue] = useState(ask.input?.initial ?? "");
  const [problem, setProblem] = useState<string>();
  useEffect(() => {
    box.current?.showModal();
    box.current?.querySelector("input")?.select();
  }, []);
  return (
    <dialog ref={box} aria-label={ask.title} onClose={onClose} className="m-auto w-[min(24rem,calc(100vw-2rem))] rounded-2xl bg-card p-5 text-ink backdrop:bg-black/50">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const wrong = ask.input?.check(value.trim());
          setProblem(wrong);
          if (wrong) return;
          box.current?.close();
          ask.onConfirm(value.trim());
        }}
      >
        <h2 className="text-lg font-bold">{ask.title}</h2>
        {ask.text && <p className="mt-1 text-muted">{ask.text}</p>}
        {ask.input && (
          <label className="mt-3 block font-bold">
            {ask.input.label}
            <input value={value} onChange={(e) => setValue(e.target.value)} maxLength={60} autoComplete="off" spellCheck={false} aria-invalid={!!problem} aria-describedby="ask-problem" className="mt-1 h-11 w-full rounded-xl border-2 border-line bg-card px-3 font-mono font-normal outline-none focus:border-brand" />
          </label>
        )}
        <p id="ask-problem" role="alert" className="mt-1 min-h-5 text-sm text-bad-ink">{problem}</p>
        <div className="mt-3 flex justify-end gap-2">
          <Button type="button" tone="plain" onClick={() => box.current?.close()}>Hủy</Button>
          <Button type="submit" tone={ask.danger ? "bad" : undefined}>{ask.confirm}</Button>
        </div>
      </form>
    </dialog>
  );
}
