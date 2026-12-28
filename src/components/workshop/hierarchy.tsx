import type { SnapshotObject } from "@/lib/csharp";

export function CubeGlyph({ size = 15, dim }: { size?: number; dim?: boolean }) {
  return <svg viewBox="0 0 16 16" width={size} height={size} aria-hidden className={`shrink-0 ${dim ? "opacity-50" : ""}`}><path d="M8 1 14.5 4.5v7L8 15 1.5 11.5v-7Z" fill="#b8b8b8" /><path d="M8 8 14.5 4.5v7L8 15Z" fill="#7d7d7d" /><path d="M8 1 14.5 4.5 8 8 1.5 4.5Z" fill="#e4e4e4" /></svg>;
}
export function UnityGlyph() {
  return <svg viewBox="0 0 16 16" width="15" height="15" aria-hidden className="shrink-0"><path d="M8 1 14 4.5v7L8 15l-6-3.5v-7Z" fill="none" stroke="currentColor" strokeWidth="1.3" /><path d="M8 8v7M8 8 2 4.5M8 8l6-3.5" stroke="currentColor" strokeWidth="1.3" /></svg>;
}

export function Hierarchy({ sceneName, objects, selected, onSelect }: { sceneName: string; objects: Pick<SnapshotObject, "id" | "name" | "active">[]; selected: number; onSelect: (id: number) => void }) {
  return (
    <div className="h-full overflow-y-auto pb-3 text-[13px] max-lg:text-[15px]" onClick={(e) => { if (e.target === e.currentTarget) onSelect(0); }}>
      <p className="flex items-center gap-1.5 bg-u-head px-2 py-1 font-semibold max-lg:py-2.5">▾ <UnityGlyph /> <span className="truncate">{sceneName}</span></p>
      <ul>
        {objects.map((o) => (
          <li key={o.id}>
            <button type="button" aria-pressed={o.id === selected} onClick={() => onSelect(o.id)} className={`flex w-full items-center gap-1.5 py-0.5 pr-2 pl-7 text-left outline-none focus-visible:ring-1 focus-visible:ring-white focus-visible:ring-inset max-lg:min-h-11 ${o.id === selected ? "bg-u-pick text-white" : "hover:bg-white/8"} ${o.active ? "" : "text-u-dim opacity-60"}`}>
              <CubeGlyph dim={!o.active} /> <span className="truncate">{o.name}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
