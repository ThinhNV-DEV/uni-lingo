"use client";

import { useRef, type ReactNode } from "react";
import { UnityIcon, type UnityIconName } from "./unity-icon";

/** Một cửa sổ của Editor. Trên điện thoại thanh tab chung ở trên thay cho tiêu đề. */
export function Panel({ title, icon, tabs, children, hidden, className = "" }: { title: string; icon?: UnityIconName; tabs?: ReactNode; children: ReactNode; hidden: boolean; className?: string }) {
  return (
    <section aria-label={title} className={`flex min-h-0 min-w-0 flex-col bg-u-panel ${hidden ? "max-lg:hidden" : ""} ${className}`}>
      <header className="flex h-7 shrink-0 bg-u-tab text-[13px] max-lg:hidden">{tabs ?? <h2 className="border-t-2 border-[#3a79bb] flex items-center gap-1.5 bg-u-panel px-2.5 font-sans font-normal">{icon && <UnityIcon name={icon} size={14} />}{title}</h2>}</header>
      <div className="min-h-0 flex-1">{children}</div>
    </section>
  );
}

/** Thanh kéo đổi cỡ hai cửa sổ cạnh nhau. Dùng được bằng phím mũi tên. */
export function Splitter({ axis, label, value, onChange, className = "" }: { axis: "x" | "y"; label: string; value: number; onChange: (percent: number) => void; className?: string }) {
  const last = useRef(0);
  const at = (e: React.PointerEvent) => (axis === "x" ? e.clientX : e.clientY);
  return (
    <div
      role="separator"
      tabIndex={0}
      aria-label={label}
      aria-orientation={axis === "x" ? "vertical" : "horizontal"}
      aria-valuenow={Math.round(value)}
      aria-valuemin={20}
      aria-valuemax={80}
      className={`shrink-0 touch-none bg-u-bar outline-none hover:bg-[#3a79bb] focus-visible:bg-[#3a79bb] max-lg:hidden ${axis === "x" ? "w-1 cursor-col-resize" : "h-1 cursor-row-resize"} ${className}`}
      onPointerDown={(e) => { e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId); last.current = at(e); }}
      onPointerMove={(e) => {
        if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
        const parent = e.currentTarget.parentElement!;
        const size = axis === "x" ? parent.clientWidth : parent.clientHeight;
        onChange(Math.min(80, Math.max(20, value + ((at(e) - last.current) / size) * 100)));
        last.current = at(e);
      }}
      onKeyDown={(e) => {
        const step = { ArrowLeft: -3, ArrowUp: -3, ArrowRight: 3, ArrowDown: 3 }[e.key];
        if (step) { e.preventDefault(); onChange(Math.min(80, Math.max(20, value + step))); }
      }}
    />
  );
}
