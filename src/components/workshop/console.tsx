"use client";

import { CircleAlert, MessageCircle, TriangleAlert } from "lucide-react";
import { useEffect, useRef, useState } from "react";

export type Level = "log" | "warning" | "error";
export type Entry = { level: Level; text: string; detail?: string; at?: { line: number; from: number; file: number } };

const looks = {
  log: { Icon: MessageCircle, color: "text-[#e6e6e6]", name: "Thông báo" },
  warning: { Icon: TriangleAlert, color: "text-[#ffc84a]", name: "Cảnh báo" },
  error: { Icon: CircleAlert, color: "text-[#ff7b72]", name: "Lỗi" },
};
const levels: Level[] = ["log", "warning", "error"];

export function Console({ entries, onClear, onOpen }: { entries: Entry[]; onClear: () => void; onOpen: (at: NonNullable<Entry["at"]>) => void }) {
  const [collapse, setCollapse] = useState(false);
  const [off, setOff] = useState<Level[]>([]);
  const list = useRef<HTMLUListElement>(null);

  const rows: (Entry & { count: number })[] = [];
  for (const e of entries) {
    if (off.includes(e.level)) continue;
    const same = collapse ? rows.findIndex((r) => r.text === e.text && r.level === e.level && r.at?.from === e.at?.from && r.at?.file === e.at?.file) : -1;
    if (same < 0) rows.push({ ...e, count: 1 });
    else rows[same] = { ...rows[same], count: rows[same].count + 1 };
  }
  useEffect(() => {
    list.current?.scrollTo({ top: list.current.scrollHeight });
  }, [entries.length]);

  const button = "h-full border-r border-u-bar px-2.5 hover:bg-white/10 max-lg:px-4";
  return (
    <div className="flex h-full flex-col text-[13px] max-lg:text-[15px]">
      <div className="flex h-6 shrink-0 items-center border-b border-u-bar bg-u-head max-lg:h-11">
        <button type="button" className={button} onClick={onClear}>Clear</button>
        <button type="button" aria-pressed={collapse} className={`${button} ${collapse ? "bg-white/20" : ""}`} onClick={() => setCollapse(!collapse)}>Collapse</button>
        <div className="ml-auto flex h-full">
          {levels.map((level) => {
            const { Icon, color, name } = looks[level];
            const count = entries.filter((e) => e.level === level).length;
            const on = !off.includes(level);
            return (
              <button key={level} type="button" aria-pressed={on} aria-label={`${name}: ${count}`} title={name} onClick={() => setOff(on ? [...off, level] : off.filter((l) => l !== level))} className={`flex h-full items-center gap-1 border-l border-u-bar px-2 ${on ? "bg-white/15" : "opacity-50"}`}>
                <Icon size={14} className={count ? color : "text-u-dim"} /> {count}
              </button>
            );
          })}
        </div>
      </div>
      <ul ref={list} role="log" aria-label="Console" className="min-h-0 flex-1 overflow-y-auto">
        {rows.map((e, i) => {
          const { Icon, color } = looks[e.level];
          const body = (
            <>
              <Icon size={18} className={`mt-0.5 shrink-0 ${color}`} aria-label={looks[e.level].name} />
              <span className="min-w-0 flex-1 wrap-anywhere whitespace-pre-wrap">{e.text}{e.detail && <span className="block font-mono text-[12px] text-u-dim">{e.detail}</span>}</span>
              {e.count > 1 && <span className="h-fit rounded-full bg-[#5a5a5a] px-2 text-xs">{e.count}</span>}
            </>
          );
          const row = `flex w-full gap-2 px-2 py-1 text-left ${i % 2 ? "bg-white/4" : ""}`;
          return <li key={i}>{e.at ? <button type="button" title="Mở dòng lỗi" className={`${row} hover:bg-white/10`} onClick={() => onOpen(e.at!)}>{body}</button> : <div className={row}>{body}</div>}</li>;
        })}
        {!entries.length && <li className="px-3 py-2 text-u-dim">Debug.Log và lỗi hiện ở đây.</li>}
      </ul>
    </div>
  );
}
