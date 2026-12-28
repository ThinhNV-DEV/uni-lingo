"use client";

import { Check, Folder, FolderOpen } from "lucide-react";
import { useState } from "react";
import type { Challenge } from "@/content/challenges";
import { UnityGlyph } from "./hierarchy";

type Dir = "Scenes" | "Scripts";

/** Cửa sổ Project: mỗi thử thách là một scene, kèm script của nó. */
export function Project({ scenes, current, solved, script, onOpenScene, onOpenScript }: { scenes: Challenge[]; current: Challenge; solved: string[]; script: string; onOpenScene: (id: string) => void; onOpenScript: () => void }) {
  const [dir, setDir] = useState<Dir>("Scenes");
  const item = "flex w-24 flex-col items-center gap-1 rounded-md p-1.5 text-center leading-tight outline-none hover:bg-white/10 focus-visible:ring-1 focus-visible:ring-white";
  return (
    <div className="flex h-full text-[13px] max-lg:text-[15px]">
      <ul className="w-28 shrink-0 border-r border-u-bar py-1">
        <li className="flex items-center gap-1.5 px-2 py-0.5 font-semibold max-lg:py-2">▾ Assets</li>
        {(["Scenes", "Scripts"] as const).map((d) => (
          <li key={d}><button type="button" aria-pressed={dir === d} onClick={() => setDir(d)} className={`flex w-full items-center gap-1.5 py-0.5 pl-5 max-lg:min-h-11 ${dir === d ? "bg-u-pick text-white" : "hover:bg-white/8"}`}>{dir === d ? <FolderOpen size={15} /> : <Folder size={15} />} {d}</button></li>
        ))}
      </ul>
      <div className="min-w-0 flex-1 overflow-y-auto">
        <p className="sticky top-0 z-10 bg-u-head px-3 py-0.5 text-u-dim">Assets › <span className="text-u-text">{dir}</span></p>
        <div className="flex flex-wrap gap-1 p-2">
          {dir === "Scripts" ? (
            <button type="button" className={item} onClick={onOpenScript}>
              <span className="grid h-11 w-9 place-items-center rounded-sm bg-[#f1f1f1] font-mono text-lg font-bold text-[#2f7d3c]">#</span>
              <span className="w-full wrap-anywhere">{script}</span>
            </button>
          ) : scenes.map((c) => (
            <button key={c.id} type="button" aria-pressed={c === current} className={`${item} ${c === current ? "bg-u-pick text-white" : ""}`} onClick={() => onOpenScene(c.id)}>
              <span className="relative grid size-11 place-items-center rounded-lg bg-[#222] text-white [&>svg]:size-7"><UnityGlyph />{solved.includes(c.id) && <span className="absolute -right-1.5 -bottom-1 grid size-4.5 place-items-center rounded-full bg-[#2f9e4f]"><Check size={12} strokeWidth={4} className="!size-3" aria-label="Đã vượt" /></span>}</span>
              {c.title}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
