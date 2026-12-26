"use client";

import { X } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import type { Card } from "@/content/schema";
import { Cubi, type Hat } from "../art/cubi";
import { EditorArt } from "../art/editor-art";
import { Button } from "../ui";
import { CodeBlock } from "./code-line";

/** Thẻ giảng trước khi vào câu hỏi. */
export function Intro({ title, cards, hat, onDone }: { title: string; cards: Card[]; hat: Hat; onDone: () => void }) {
  const [index, setIndex] = useState(0);
  const card = cards[index];
  const next = () => (index + 1 < cards.length ? setIndex(index + 1) : onDone());

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key !== "Enter" || e.repeat || (e.target as Element).closest?.("a, button")) return;
      next();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="mx-auto flex w-full max-w-3xl items-center gap-3 px-4 py-5">
        <Link href="/learn" aria-label="Thoát" className="grid size-11 shrink-0 place-items-center rounded-xl text-muted hover:text-ink"><X /></Link>
        <h1 className="flex-1 truncate text-lg font-bold">{title}</h1>
        <p className="font-semibold text-muted">{index + 1}/{cards.length}</p>
      </header>
      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 px-4 pt-4 pb-32 md:flex-row md:items-start md:pt-14">
        <Cubi className="w-28 shrink-0 md:w-48" hat={hat} mood={index + 1 === cards.length ? "cheer" : "happy"} />
        <article key={index} className="min-w-0 flex-1 space-y-5" aria-live="polite">
          <h2 className="text-3xl leading-tight font-extrabold text-balance md:text-4xl">{card.title}</h2>
          <p className="max-w-prose text-lg leading-relaxed">{card.text}</p>
          {card.code && <CodeBlock code={card.code} />}
          {card.art && <EditorArt art={card.art} />}
        </article>
      </main>
      <footer className="fixed inset-x-0 bottom-0 border-t-2 border-line bg-card pb-[env(safe-area-inset-bottom)]">
        <div className="mx-auto flex max-w-3xl gap-3 px-4 py-4 sm:justify-end">
          {index > 0 && <Button tone="plain" onClick={() => setIndex(index - 1)}>Quay lại</Button>}
          <Button onClick={next} className="flex-1 sm:min-w-44 sm:flex-none">{index + 1 < cards.length ? "Tiếp" : "Làm bài thôi"}</Button>
        </div>
      </footer>
    </div>
  );
}
