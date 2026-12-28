"use client";

import { Undo2 } from "lucide-react";
import { useId, useRef, useState, type ReactNode } from "react";
import type { ComponentInfo, Edit, Field, FieldValue, SnapshotObject } from "@/lib/csharp";
import { COMPONENTS } from "@/lib/scene-doc";
import { Menu, type MenuItem } from "./menu";
import { componentIcon, UnityIcon } from "./unity-icon";

const LABELS: Record<string, string> = { localPosition: "Position", localEulerAngles: "Rotation", localScale: "Scale", backgroundColor: "Background" };
const TITLES: Record<string, string> = { fieldOfView: "Field of View" };
/** jumpForce thành Jump Force, đúng cách Unity đặt nhãn. */
const nicify = (path: string) => { const name = path.split(".").at(-1)!; return LABELS[name] ?? TITLES[name] ?? spaced(name); };
const spaced = (name: string) => name.replace(/^(m_|_)/, "").replace(/([a-z0-9])([A-Z])/g, "$1 $2").replace(/^./, (c) => c.toUpperCase());
const show = (n: number) => String(Math.round(n * 1000) / 1000);

const input = "h-5.5 w-full min-w-0 rounded-sm border border-u-bar bg-u-field px-1.5 text-u-text outline-none focus:border-[#3a79bb] disabled:opacity-60 max-lg:h-10";

function NumberInput({ value, onChange, label, whole }: { value: number; onChange: (n: number) => void; label: string; whole?: boolean }) {
  // Đang gõ thì giữ nguyên chữ người dùng gõ, kể cả lúc chưa thành số như "-" hay "0."
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <input
      inputMode="decimal"
      aria-label={label}
      value={draft ?? show(value)}
      onFocus={(e) => { setDraft(show(value)); e.target.select(); }}
      onBlur={() => setDraft(null)}
      onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); }}
      onChange={(e) => {
        setDraft(e.target.value);
        const n = Number(e.target.value.replace(",", "."));
        if (e.target.value.trim() && Number.isFinite(n) && Math.abs(n) < 1e6 && (!whole || Number.isInteger(n))) onChange(n);
      }}
      className={input}
    />
  );
}

function TextInput({ value, onChange, label, id, list }: { value: string; onChange: (text: string) => void; label: string; id?: string; list?: string }) {
  const [draft, setDraft] = useState<string | null>(null);
  return <input id={id} list={list} aria-label={label} value={draft ?? value} maxLength={200} onBlur={() => setDraft(null)} onChange={(e) => { setDraft(e.target.value); onChange(e.target.value); }} className={input} />;
}

/** Nhãn của ô số: kéo ngang để tăng giảm. */
function Scrub({ value, onChange, children, className = "", whole }: { value: number; onChange: (n: number) => void; children: ReactNode; className?: string; whole?: boolean }) {
  const start = useRef({ x: 0, value: 0 });
  return (
    <span
      className={`cursor-ew-resize touch-none select-none ${className}`}
      onPointerDown={(e) => { e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId); start.current = { x: e.clientX, value }; }}
      onPointerMove={(e) => {
        if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
        const next = start.current.value + (e.clientX - start.current.x) * (whole ? 0.1 : 0.03);
        onChange(whole ? Math.round(next) : Math.round(next * 100) / 100);
      }}
    >
      {children}
    </span>
  );
}

const hex = (c: number[]) => `#${c.slice(0, 3).map((v) => Math.round(Math.min(1, Math.max(0, v)) * 255).toString(16).padStart(2, "0")).join("")}`;

function Control({ field, label, objects, onChange }: { field: Field; label: string; objects: SnapshotObject[]; onChange: (value: FieldValue) => void }) {
  const { kind, value } = field;
  switch (kind) {
    case "float":
    case "int":
      return field.range ? (
        <>
          <input type="range" aria-label={`${label}, thanh trượt`} min={field.range[0]} max={field.range[1]} step={kind === "int" ? 1 : (field.range[1] - field.range[0]) / 200} value={value as number} onChange={(e) => onChange(Number(e.target.value))} className="min-w-0 flex-1 accent-[#8ab4d8]" />
          <span className="w-13 shrink-0"><NumberInput label={label} whole={kind === "int"} value={value as number} onChange={(n) => onChange(Math.min(field.range![1], Math.max(field.range![0], n)))} /></span>
        </>
      ) : <NumberInput label={label} whole={kind === "int"} value={value as number} onChange={onChange} />;
    case "bool":
      return <input type="checkbox" aria-label={label} checked={value as boolean} onChange={(e) => onChange(e.target.checked)} className="size-4 accent-[#3a79bb] max-lg:size-6" />;
    case "string":
      return <TextInput label={label} value={value as string} onChange={onChange} />;
    case "vector2":
    case "vector3": {
      const v = value as number[];
      return <>{v.map((n, i) => {
        const set = (x: number) => onChange(v.map((old, j) => (j === i ? x : old)));
        return <span key={i} className="flex min-w-0 flex-1 items-center gap-1"><Scrub value={n} onChange={set} className="text-u-dim">{"XYZ"[i]}</Scrub><NumberInput label={`${label} ${"XYZ"[i]}`} value={n} onChange={set} /></span>;
      })}</>;
    }
    case "color": {
      const c = value as number[];
      return <input type="color" aria-label={label} value={hex(c)} onChange={(e) => onChange([1, 3, 5].map((i) => parseInt(e.target.value.slice(i, i + 2), 16) / 255).concat(c[3]))} className="h-5.5 w-full cursor-pointer rounded-sm border border-u-bar bg-u-field p-0 max-lg:h-10" />;
    }
    case "enum":
      return <select aria-label={label} value={value as string} onChange={(e) => onChange(e.target.value)} className={input}>{field.options!.map((o) => <option key={o}>{o}</option>)}</select>;
    case "constraints": {
      const flags = value as number;
      return (
        <span className="space-y-1">
          {([["Position", 1], ["Rotation", 4]] as const).map(([what, shift]) => (
            <span key={what} className="flex items-center gap-2">
              <span className="w-18 text-u-dim">{what}</span>
              {["X", "Y", "Z"].map((axis, i) => {
                const bit = 1 << (shift + i);
                return <label key={axis} className="flex items-center gap-1"><input type="checkbox" aria-label={`Freeze ${what} ${axis}`} checked={(flags & bit) !== 0} onChange={(e) => onChange(e.target.checked ? flags | bit : flags & ~bit)} className="size-3.5 accent-[#3a79bb] max-lg:size-6" />{axis}</label>;
              })}
            </span>
          ))}
        </span>
      );
    }
    case "object":
      return (
        <select aria-label={label} value={value as number} onChange={(e) => onChange(Number(e.target.value))} className={input}>
          <option value={0}>None ({field.type})</option>
          {field.options!.map((id) => <option key={id} value={id}>{objects.find((o) => o.id === id)?.name} ({field.type})</option>)}
        </select>
      );
  }
}

const TAGS = ["Untagged", "Player", "Enemy", "Coin", "Ground", "Finish", "MainCamera"];
export const NAME_INPUT = "inspector-name";

type Props = {
  object?: SnapshotObject;
  components?: ComponentInfo[];
  objects: SnapshotObject[];
  edits: Edit[];
  /** Hiện nút trả từng ô về giá trị gốc, chỉ có ý nghĩa khi cảnh có sẵn bản gốc. */
  revertible: boolean;
  playing: boolean;
  /** Script phải có trên object này nhưng code chưa có class đó, hoặc đang lỗi. */
  missing: string[];
  scripts: string[];
  onEdit: (edit: Edit) => void;
  onRevert: (edit: Pick<Edit, "id" | "component" | "field">) => void;
  onReparent: (id: number, parent?: number) => void;
  onAdd: (component: string) => void;
  /** Không có khi đang làm thử thách: thử thách chỉ dùng một file. */
  onNewScript?: () => void;
  onRemove: (component: string) => void;
};

export function Inspector({ object, components, objects, edits, revertible, playing, missing, scripts, onEdit, onRevert, onReparent, onAdd, onNewScript, onRemove }: Props) {
  const tags = useId();
  if (!object) return <p className="p-4 text-[13px] text-u-dim max-lg:text-[15px]">Chọn một object trong Hierarchy hoặc Scene để xem chi tiết.</p>;
  const { id } = object;
  const changed = (component: string, field: string) => revertible && edits.some((e) => e.id === id && e.component === component && e.field === field);
  // Quaternion làm 100 độ thành 80, 180, 180: khi chưa Play thì hiện đúng số người dùng đã gõ
  const typedAngles = playing ? undefined : (edits.find((e) => e.id === id && e.field === "localEulerAngles")?.value as number[] | undefined);
  const parentOf = (o?: SnapshotObject) => objects.find((x) => x.id === o?.parent);
  const isBelow = (o: SnapshotObject) => { for (let p: SnapshotObject | undefined = o; p; p = parentOf(p)) if (p.id === id) return true; return false; };
  const has = new Set([...(components?.map((c) => c.type) ?? []), ...missing]);
  const addItem = (name: string): MenuItem => ({ label: scripts.includes(name) ? name : spaced(name), icon: scripts.includes(name) ? "script" : componentIcon(name), disabled: has.has(name), onSelect: () => onAdd(name) });
  const removeButton = (name: string) => <button type="button" aria-label={`Gỡ ${name}`} title="Gỡ component" disabled={playing} onClick={() => onRemove(name)} className="ml-auto grid size-5 place-items-center opacity-70 hover:opacity-100 disabled:opacity-0 max-lg:size-10"><UnityIcon name="trash" /></button>;

  return (
    <div className="h-full overflow-y-auto pb-6 text-[13px] max-lg:text-[15px]">
      {playing && <p className="bg-[#4d4427] px-3 py-1.5 text-[#ffe08a]">Đang Play: sửa ở đây sẽ mất khi dừng.</p>}
      <div className="flex items-center gap-2 px-3 py-2">
        <UnityIcon name="GameObject" size={24} />
        <input type="checkbox" aria-label="Bật object" checked={object.active} onChange={(e) => onEdit({ id, component: "GameObject", field: "active", value: e.target.checked })} className="size-4 accent-[#3a79bb] max-lg:size-6" />
        <TextInput id={NAME_INPUT} label="Tên object" value={object.name} onChange={(name) => { if (name.trim()) onEdit({ id, component: "GameObject", field: "name", value: name }); }} />
      </div>
      <div className="grid grid-cols-[auto_1fr] items-center gap-x-2 gap-y-1 px-3 pb-2">
        <span>Tag</span>
        <span className="flex"><TextInput list={tags} label="Tag" value={object.tag} onChange={(tag) => { if (tag.trim()) onEdit({ id, component: "GameObject", field: "tag", value: tag.trim() }); }} /></span>
        <datalist id={tags}>{[...new Set([...TAGS, ...objects.map((o) => o.tag)])].map((t) => <option key={t} value={t} />)}</datalist>
        <label htmlFor={`${tags}p`}>Parent</label>
        <select id={`${tags}p`} disabled={playing} value={object.parent ?? 0} onChange={(e) => onReparent(id, Number(e.target.value) || undefined)} className={input}>
          <option value={0}>Không có</option>
          {objects.filter((o) => !isBelow(o)).map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
        </select>
      </div>
      {components?.map((c, n) => (
        <section key={`${c.type}${n}`} aria-label={c.type} className="border-t border-u-bar">
          <h3 className="flex items-center gap-2 bg-u-head px-3 py-1 font-sans font-semibold max-lg:py-2">
            <UnityIcon name="foldout" size={12} />
            <UnityIcon name={c.script ? "script" : componentIcon(c.type)} />
            {c.enabled !== undefined && <input type="checkbox" aria-label={`Bật ${c.type}`} checked={c.enabled} onChange={(e) => onEdit({ id, component: c.type, field: "enabled", value: e.target.checked })} className="size-3.5 accent-[#3a79bb] max-lg:size-6" />}
            {c.script ? `${c.type} (Script)` : spaced(c.type)}
            {c.type !== "Transform" && removeButton(c.type)}
          </h3>
          <div className="space-y-1 px-3 py-2">
            {c.script && <p className="flex items-center gap-2 text-u-dim"><span className="w-[34%] shrink-0">Script</span><UnityIcon name="script" /><span className="truncate">{c.type}.cs</span></p>}
            {c.fields.map((given) => {
              const f = given.name === "localEulerAngles" && typedAngles?.length === 3 ? { ...given, value: typedAngles } : given;
              const label = nicify(f.name);
              const edited = !playing && changed(c.type, f.name);
              const set = (value: FieldValue) => onEdit({ id, component: c.type, field: f.name, value, ...(f.kind === "object" && { ref: true }) });
              const wide = f.kind === "vector3";
              const name = <span className={edited ? "font-bold text-white" : ""}>{label}</span>;
              return (
                <div key={f.name}>
                  {(f.header || f.name === "material.dynamicFriction") && <h4 className="flex items-center gap-1.5 pt-2 pb-1 font-bold">{!f.header && <UnityIcon name="PhysicMaterial" />}{f.header ?? "Physics Material"}</h4>}
                  <div className={`-ml-3 flex items-center gap-2 border-l-[3px] pl-[9px] ${edited ? "border-[#4aa3ff]" : "border-transparent"} ${wide ? "max-xl:flex-wrap" : ""}`}>
                    {f.kind === "float" || f.kind === "int"
                      ? <Scrub whole={f.kind === "int"} value={f.value as number} onChange={(v) => set(f.range ? Math.min(f.range[1], Math.max(f.range[0], v)) : v)} className="w-[34%] shrink-0 truncate">{name}</Scrub>
                      : <span className={`shrink-0 truncate ${wide ? "w-[24%] max-xl:w-full" : "w-[34%]"}`}>{name}</span>}
                    <span className="flex min-w-0 flex-1 items-center gap-1.5"><Control field={f} label={label} objects={objects} onChange={set} /></span>
                    {edited && <button type="button" title="Về giá trị gốc" aria-label={`Trả ${label} về giá trị gốc`} onClick={() => onRevert({ id, component: c.type, field: f.name })} className="grid size-5 shrink-0 place-items-center text-[#9fcbff] hover:text-white max-lg:size-10"><Undo2 size={14} /></button>}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      ))}
      {components && missing.map((name) => (
        <section key={name} aria-label={name} className="border-t border-u-bar">
          <h3 className="flex items-center gap-2 bg-u-head px-3 py-1 font-sans font-semibold"><UnityIcon name="foldout" size={12} /><UnityIcon name="script" /> {name === "*" ? "Script" : `${name} (Script)`}{name !== "*" && removeButton(name)}</h3>
          <p className="px-3 py-2 text-[#ffd479]">Không nạp được script. Hãy sửa hết lỗi biên dịch trong Console, và kiểm tra class có kế thừa MonoBehaviour.</p>
        </section>
      ))}
      {components && !playing && (
        <div className="border-t border-u-bar pt-3 text-center">
          <Menu
            label="Add Component"
            className="h-7 w-48 rounded-sm border border-u-bar bg-[#585858] hover:bg-[#676767] max-lg:h-11"
            items={[
              ...(scripts.length || onNewScript ? [{ heading: "Scripts" }, ...scripts.map(addItem)] : []),
              ...(onNewScript ? [{ label: "New Script...", icon: "script" as const, onSelect: onNewScript }] : []),
              { heading: "Physics" }, ...COMPONENTS.slice(0, 5).map(addItem),
              { heading: "Rendering" }, ...COMPONENTS.slice(5).map(addItem),
            ]}
          >
            Add Component
          </Menu>
        </div>
      )}
    </div>
  );
}
