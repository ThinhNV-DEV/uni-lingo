import type { Art } from "@/content/schema";

/** Vẽ lại cửa sổ Hierarchy và Inspector của Unity để người học quen mắt. */
export function EditorArt({ art }: { art: Art }) {
  const hierarchy = art.kind === "hierarchy";
  return (
    <figure className="max-w-md overflow-hidden rounded-lg border border-[#191919] bg-[#383838] text-[14px] text-[#d2d2d2]" aria-label={hierarchy ? "Cửa sổ Hierarchy" : "Cửa sổ Inspector"}>
      <figcaption className="flex bg-[#282828]"><span className="border-t-2 border-[#3a79bb] bg-[#383838] px-3 py-1.5">{hierarchy ? "Hierarchy" : "Inspector"}</span></figcaption>
      {hierarchy ? (
        <ul className="py-1.5">
          <li className="bg-[#2e2e2e] px-2 py-1 font-semibold">▾ SampleScene</li>
          {art.items.map((item, i) => {
            const child = item.startsWith("  ");
            const parent = art.items[i + 1]?.startsWith("  ") && !child;
            return <li key={i} className="flex items-center gap-1.5 py-1" style={{ paddingLeft: child ? 46 : 24 }}><span className="w-3 text-[#9a9a9a]">{parent && "▾"}</span><CubeGlyph />{item.trim()}</li>;
          })}
        </ul>
      ) : (
        <div>
          <p className="flex items-center gap-2 px-3 py-2.5"><CubeGlyph /><span className="flex-1 rounded-sm border border-[#1c1c1c] bg-[#2a2a2a] px-2 py-0.5">{art.name}</span></p>
          {art.components.map((c) => (
            <section key={c.name} className="border-t border-[#1f1f1f]">
              <h3 className="bg-[#3e3e3e] px-3 py-1.5 font-sans font-semibold">{c.fields.length ? "▾" : "▸"} {c.name}</h3>
              {c.fields.length > 0 && <dl className="space-y-1 px-3 py-2">
                {c.fields.map(([label, value]) => (
                  <div key={label} className="flex items-center gap-2"><dt className="w-2/5 shrink-0 pl-3">{label}</dt><dd className="flex min-w-0 flex-1 gap-1.5"><Value value={value} /></dd></div>
                ))}
              </dl>}
            </section>
          ))}
        </div>
      )}
    </figure>
  );
}

function CubeGlyph() {
  return <svg viewBox="0 0 16 16" width="15" height="15" aria-hidden><path d="M8 1 14.5 4.5v7L8 15 1.5 11.5v-7Z" fill="#b8b8b8" /><path d="M8 8 14.5 4.5v7L8 15Z" fill="#7d7d7d" /><path d="M8 1 14.5 4.5 8 8 1.5 4.5Z" fill="#e4e4e4" /></svg>;
}

function Value({ value }: { value: string }) {
  if (value === "Bật" || value === "Tắt") return <span className="grid size-4.5 place-items-center rounded-sm border border-[#1c1c1c] bg-[#2a2a2a] text-[12px]" role="img" aria-label={value}>{value === "Bật" && "✓"}</span>;
  const parts = value.split("  ");
  const box = "min-w-0 flex-1 truncate rounded-sm border border-[#1c1c1c] bg-[#2a2a2a] px-1.5";
  return parts.length === 3 ? parts.map((p, i) => <span key={i} className="flex min-w-0 flex-1 items-center gap-1"><span className="text-[#9a9a9a]">{"XYZ"[i]}</span><span className={box}>{p}</span></span>) : <span className={box}>{value}</span>;
}
