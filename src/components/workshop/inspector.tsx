"use client";

import { Undo2 } from "lucide-react";
import { useRef, useState, type ReactNode } from "react";
import type { ComponentInfo, Edit, Field, FieldValue, SnapshotObject } from "@/lib/csharp";
import { CubeGlyph } from "./hierarchy";

const LABELS: Record<string, string> = { localPosition: "Position", localEulerAngles: "Rotation", localScale: "Scale", backgroundColor: "Background" };
const TITLES: Record<string, string> = { fieldOfView: "Field of View" };
/** jumpForce thành Jump Force, đúng cách Unity đặt nhãn. */
const nicify = (name: string) => LABELS[name] ?? TITLES[name] ?? name.replace(/^(m_|_)/, "").replace(/([a-z0-9])([A-Z])/g, "$1 $2").replace(/^./, (c) => c.toUpperCase());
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

function TextInput({ value, onChange, label }: { value: string; onChange: (text: string) => void; label: string }) {
  const [draft, setDraft] = useState<string | null>(null);
  return <input aria-label={label} value={draft ?? value} maxLength={200} onBlur={() => setDraft(null)} onChange={(e) => { setDraft(e.target.value); onChange(e.target.value); }} className={input} />;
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
    case "object":
      return (
        <select aria-label={label} value={value as number} onChange={(e) => onChange(Number(e.target.value))} className={input}>
          <option value={0}>None ({field.type})</option>
          {field.options!.map((id) => <option key={id} value={id}>{objects.find((o) => o.id === id)?.name} ({field.type})</option>)}
        </select>
      );
  }
}

type Props = {
  object?: SnapshotObject;
  components?: ComponentInfo[];
  objects: SnapshotObject[];
  edits: Edit[];
  playing: boolean;
  /** Object này phải có script nhưng code đang lỗi nên không gắn được. */
  scriptMissing: boolean;
  onEdit: (edit: Edit) => void;
  onRevert: (edit: Pick<Edit, "id" | "component" | "field">) => void;
};

export function Inspector({ object, components, objects, edits, playing, scriptMissing, onEdit, onRevert }: Props) {
  if (!object) return <p className="p-4 text-[13px] text-u-dim max-lg:text-[15px]">Chọn một object trong Hierarchy hoặc Scene để xem chi tiết.</p>;
  const { id } = object;
  const changed = (component: string, field: string) => edits.some((e) => e.id === id && e.component === component && e.field === field);

  return (
    <div className="h-full overflow-y-auto pb-6 text-[13px] max-lg:text-[15px]">
      {playing && <p className="bg-[#4d4427] px-3 py-1.5 text-[#ffe08a]">Đang Play: sửa ở đây sẽ mất khi dừng.</p>}
      <div className="flex items-center gap-2 px-3 py-2">
        <CubeGlyph size={20} />
        <input type="checkbox" aria-label="Bật object" checked={object.active} onChange={(e) => onEdit({ id, component: "GameObject", field: "active", value: e.target.checked })} className="size-4 accent-[#3a79bb] max-lg:size-6" />
        <p className="min-w-0 flex-1 truncate rounded-sm border border-u-bar bg-u-field px-1.5 py-0.5">{object.name}</p>
      </div>
      <p className="px-3 pb-2 text-u-dim">Tag <span className="text-u-text">{object.tag}</span></p>
      {components?.map((c, n) => (
        <section key={`${c.type}${n}`} aria-label={c.type} className="border-t border-u-bar">
          <h3 className="flex items-center gap-2 bg-u-head px-3 py-1 font-sans font-semibold max-lg:py-2">
            <span aria-hidden>▾</span>
            {c.enabled !== undefined && <input type="checkbox" aria-label={`Bật ${c.type}`} checked={c.enabled} onChange={(e) => onEdit({ id, component: c.type, field: "enabled", value: e.target.checked })} className="size-3.5 accent-[#3a79bb] max-lg:size-6" />}
            {c.script ? `${c.type} (Script)` : c.type.replace(/([a-z])([A-Z])/g, "$1 $2")}
          </h3>
          <div className="space-y-1 px-3 py-2">
            {c.script && <p className="flex items-center gap-2 text-u-dim"><span className="w-[34%] shrink-0">Script</span><span className="truncate">{c.type}.cs</span></p>}
            {c.fields.map((f) => {
              const label = nicify(f.name);
              const edited = !playing && changed(c.type, f.name);
              const set = (value: FieldValue) => onEdit({ id, component: c.type, field: f.name, value });
              const wide = f.kind === "vector3";
              const name = <span className={edited ? "font-bold text-white" : ""}>{label}</span>;
              return (
                <div key={f.name}>
                  {f.header && <h4 className="pt-2 pb-1 font-bold">{f.header}</h4>}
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
      {scriptMissing && (
        <section className="border-t border-u-bar">
          <h3 className="bg-u-head px-3 py-1 font-sans font-semibold">▾ Script</h3>
          <p className="px-3 py-2 text-[#ffd479]">Không nạp được script. Hãy sửa hết lỗi biên dịch trong Console.</p>
        </section>
      )}
    </div>
  );
}
