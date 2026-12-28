"use client";

import { useState } from "react";
import type { Shape, SnapshotObject } from "@/lib/csharp";
import { ContextMenu, Menu, menuAt, type MenuAt, type MenuItem } from "./menu";
import { UnityIcon } from "./unity-icon";

const SHAPES: [Shape, string][] = [["cube", "Cube"], ["sphere", "Sphere"], ["capsule", "Capsule"], ["cylinder", "Cylinder"], ["plane", "Plane"]];
const makeItems = (make: (shape: Shape) => void, disabled?: boolean): MenuItem[] => [
  { label: "Create Empty", disabled, onSelect: () => make("empty") },
  { heading: "3D Object" },
  ...SHAPES.map(([shape, label]) => ({ label, disabled, onSelect: () => make(shape) })),
  { heading: "Khác" },
  { label: "Camera", disabled, onSelect: () => make("camera") },
  { label: "Directional Light", disabled, onSelect: () => make("light") },
];

type Props = {
  sceneName: string;
  objects: SnapshotObject[];
  selected: number;
  onSelect: (id: number) => void;
  /** Đang Play hoặc C# chưa sẵn sàng: chỉ xem. */
  locked: boolean;
  onCreate: (shape: Shape, parent?: number) => void;
  onDuplicate: (id: number) => void;
  onDelete: (id: number) => void;
  onRename: (id: number) => void;
  onReparent: (id: number, parent?: number) => void;
};

export function Hierarchy({ sceneName, objects, selected, onSelect, locked, onCreate, onDuplicate, onDelete, onRename, onReparent }: Props) {
  const [closed, setClosed] = useState<number[]>([]);
  const [dragging, setDragging] = useState(0);
  /** Object đang được rê tới, 0 là ngoài cùng. */
  const [over, setOver] = useState<number | null>(null);

  const [menu, setMenu] = useState<MenuAt | null>(null);

  const byId = new Map(objects.map((o) => [o.id, o]));
  const above = (o: SnapshotObject) => { const line = []; for (let p = o.parent; p; p = byId.get(p)?.parent) line.push(p); return line; };
  const parents = new Set(objects.map((o) => o.parent));
  const current = byId.get(selected);

  /** Lệnh cho một object, dùng chung cho nút ⋮ và chuột phải. */
  const commands = (o: SnapshotObject): MenuItem[] => [
    { heading: locked ? `${o.name} (dừng Play để sửa)` : o.name },
    { label: "Rename", hint: "F2", disabled: locked, onSelect: () => onRename(o.id) },
    { label: "Duplicate", hint: "Ctrl+D", disabled: locked, onSelect: () => onDuplicate(o.id) },
    { label: "Delete", hint: "Del", disabled: locked, onSelect: () => onDelete(o.id) },
    { label: "Đưa ra ngoài cùng", disabled: locked || !o.parent, onSelect: () => onReparent(o.id) },
    "-",
    { heading: "Tạo object con" },
    ...makeItems((shape) => { setClosed(closed.filter((c) => c !== o.id)); onCreate(shape, o.id); }, locked),
  ];

  const canDrop = (target: number) => dragging !== 0 && target !== dragging && !(target && above(byId.get(target)!).includes(dragging));
  const dropProps = (target: number) => ({
    onDragOver: (e: React.DragEvent) => { e.stopPropagation(); if (canDrop(target)) { e.preventDefault(); setOver(target); } },
    onDrop: (e: React.DragEvent) => { e.preventDefault(); e.stopPropagation(); if (canDrop(target)) onReparent(dragging, target || undefined); setDragging(0); setOver(null); },
  });
  const tool = "grid h-full w-7 place-items-center hover:bg-white/10 disabled:opacity-40 max-lg:w-11";

  return (
    <div className="flex h-full flex-col text-[13px] max-lg:text-[15px]">
      <div className="flex h-6 shrink-0 items-center border-b border-u-bar bg-u-head max-lg:h-11">
        <Menu label="Tạo object" disabled={locked} className={tool} items={makeItems((shape) => onCreate(shape))}><UnityIcon name="plus" /></Menu>
        <span className="flex-1" />
        <Menu label="Lệnh cho object đang chọn" disabled={locked || !current} className={tool} items={current ? commands(current) : []}><UnityIcon name="menu" /></Menu>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto pb-6" onClick={(e) => { if (e.target === e.currentTarget) onSelect(0); }} onContextMenu={(e) => setMenu(menuAt(e, "Tạo object", makeItems((shape) => onCreate(shape), locked)))} {...dropProps(0)}>
        <p className={`flex items-center gap-1.5 px-2 py-1 font-semibold max-lg:py-2.5 ${over === 0 ? "bg-u-pick" : "bg-u-head"}`}><UnityIcon name="foldout" size={12} /> <UnityIcon name="scene" /> <span className="truncate">{sceneName}</span></p>
        <ul>
          {objects.map((o) => {
            const line = above(o);
            if (line.some((p) => closed.includes(p))) return null;
            const shown = o.active && line.every((p) => byId.get(p)?.active);
            const shut = closed.includes(o.id);
            return (
              <li
                key={o.id}
                className={`flex ${o.id === selected ? "bg-u-pick text-white" : over === o.id ? "bg-white/20" : "hover:bg-white/8"} ${shown ? "" : "text-u-dim opacity-60"}`}
                style={{ paddingLeft: 10 + line.length * 14 }}
                draggable={!locked}
                onDragStart={(e) => { e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", o.name); setDragging(o.id); }}
                onDragEnd={() => { setDragging(0); setOver(null); }}
                onContextMenu={(e) => { onSelect(o.id); setMenu(menuAt(e, `Lệnh cho ${o.name}`, commands(o))); }}
                {...dropProps(o.id)}
              >
                {parents.has(o.id)
                  ? <button type="button" aria-expanded={!shut} aria-label={`${shut ? "Mở" : "Thu gọn"} ${o.name}`} onClick={() => setClosed(shut ? closed.filter((c) => c !== o.id) : [...closed, o.id])} className="grid w-4 shrink-0 place-items-center max-lg:w-8"><UnityIcon name="foldout" size={12} className={shut ? "-rotate-90" : ""} /></button>
                  : <span className="w-4 shrink-0 max-lg:w-8" />}
                <button type="button" aria-pressed={o.id === selected} onClick={() => onSelect(o.id)} className="flex min-w-0 flex-1 items-center gap-1.5 py-0.5 pr-2 text-left outline-none focus-visible:ring-1 focus-visible:ring-white focus-visible:ring-inset max-lg:min-h-11">
                  <UnityIcon name="GameObject" className={shown ? "" : "opacity-50"} /> <span className="truncate">{o.name}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
      <ContextMenu at={menu} onClose={() => setMenu(null)} />
    </div>
  );
}
