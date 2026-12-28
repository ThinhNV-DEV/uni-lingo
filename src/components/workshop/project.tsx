"use client";

import { Check, Folder, FolderOpen, Gamepad2, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import type { Challenge } from "@/content/challenges";
import type { GameEntry } from "@/lib/games";
import { UnityGlyph } from "./hierarchy";

type Dir = "Scenes" | "Scripts";
type Props = {
  challenges: Challenge[];
  solved: string[];
  games: GameEntry[];
  /** id của thử thách hoặc game đang mở. */
  current: string;
  onOpenChallenge: (id: string) => void;
  onOpenGame: (id: string) => void;
  onNewGame: () => void;
  /** Chỉ có khi đang mở game tự làm. */
  onDeleteGame?: () => void;
  scripts: { id: number; name: string }[];
  script?: number;
  onOpenScript: (id: number) => void;
  onNewScript?: () => void;
  onDeleteScript?: () => void;
};

/** Cửa sổ Project: các scene tự làm, các thử thách, và script của scene đang mở. */
export function Project({ challenges, solved, games, current, onOpenChallenge, onOpenGame, onNewGame, onDeleteGame, scripts, script, onOpenScript, onNewScript, onDeleteScript }: Props) {
  const [dir, setDir] = useState<Dir>("Scenes");
  const item = "flex w-24 flex-col items-center gap-1 rounded-md p-1.5 text-center leading-tight outline-none hover:bg-white/10 focus-visible:ring-1 focus-visible:ring-white";
  const icon = "relative grid size-11 place-items-center rounded-lg text-white";
  const onDelete = dir === "Scenes" ? onDeleteGame : script === undefined ? undefined : onDeleteScript;
  const adder = (label: string, onClick: () => void) => (
    <button type="button" className={item} onClick={onClick}><span className={`${icon} border-2 border-dashed border-[#8a8a8a]`}><Plus size={22} /></span>{label}</button>
  );
  const heading = "w-full px-1.5 pt-1 text-u-dim";
  return (
    <div className="flex h-full text-[13px] max-lg:text-[15px]">
      <ul className="w-28 shrink-0 border-r border-u-bar py-1">
        <li className="flex items-center gap-1.5 px-2 py-0.5 font-semibold max-lg:py-2">▾ Assets</li>
        {(["Scenes", "Scripts"] as const).map((d) => (
          <li key={d}><button type="button" aria-pressed={dir === d} onClick={() => setDir(d)} className={`flex w-full items-center gap-1.5 py-0.5 pl-5 max-lg:min-h-11 ${dir === d ? "bg-u-pick text-white" : "hover:bg-white/8"}`}>{dir === d ? <FolderOpen size={15} /> : <Folder size={15} />} {d}</button></li>
        ))}
      </ul>
      <div className="min-w-0 flex-1 overflow-y-auto">
        <p className="sticky top-0 z-10 flex items-center bg-u-head px-3 py-0.5 text-u-dim">
          <span className="shrink-0">Assets › <span className="text-u-text">{dir}</span></span>
          {onDelete && <button type="button" onClick={onDelete} className="ml-auto flex items-center gap-1 whitespace-nowrap hover:text-white max-lg:min-h-10"><Trash2 size={13} /> {dir === "Scenes" ? "Xóa scene" : "Xóa script"}</button>}
        </p>
        <div className="flex flex-wrap gap-1 p-2">
          {dir === "Scripts" ? (
            <>
              {scripts.map((s) => (
                <button key={s.id} type="button" aria-pressed={s.id === script} className={`${item} ${s.id === script ? "bg-u-pick text-white" : ""}`} onClick={() => onOpenScript(s.id)}>
                  <span className="grid h-11 w-9 place-items-center rounded-sm bg-[#f1f1f1] font-mono text-lg font-bold text-[#2f7d3c]">#</span>
                  <span className="w-full wrap-anywhere">{s.name}</span>
                </button>
              ))}
              {onNewScript && adder("Script mới", onNewScript)}
            </>
          ) : (
            <>
              <h3 className={heading}>Game của tôi</h3>
              {games.map((g) => (
                <button key={g.id} type="button" aria-pressed={g.id === current} className={`${item} ${g.id === current ? "bg-u-pick text-white" : ""}`} onClick={() => onOpenGame(g.id)}>
                  <span className={`${icon} bg-brand`}><Gamepad2 size={26} /></span>
                  <span className="w-full wrap-anywhere">{g.name}</span>
                </button>
              ))}
              {adder("Scene mới", onNewGame)}
              <h3 className={heading}>Thử thách</h3>
              {challenges.map((c) => (
                <button key={c.id} type="button" aria-pressed={c.id === current} className={`${item} ${c.id === current ? "bg-u-pick text-white" : ""}`} onClick={() => onOpenChallenge(c.id)}>
                  <span className={`${icon} bg-[#222] [&>svg]:size-7`}><UnityGlyph />{solved.includes(c.id) && <span className="absolute -right-1.5 -bottom-1 grid size-4.5 place-items-center rounded-full bg-[#2f9e4f]"><Check size={12} strokeWidth={4} className="!size-3" aria-label="Đã vượt" /></span>}</span>
                  {c.title}
                </button>
              ))}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
