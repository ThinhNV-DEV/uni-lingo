"use client";

import { useId, useRef, type ReactNode } from "react";

export type MenuItem = { label: ReactNode; key?: string; hint?: string; disabled?: boolean; onSelect: () => void } | "-" | { heading: string };

/** Nút mở menu thả xuống. Dùng popover của trình duyệt nên không bị cửa sổ cha cắt mất. */
export function Menu({ label, children, items, className = "", disabled }: { label: string; children: ReactNode; items: MenuItem[]; className?: string; disabled?: boolean }) {
  const id = useId();
  const button = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const focus = (step: number) => {
    const all = [...list.current!.querySelectorAll<HTMLButtonElement>("button:not(:disabled)")];
    const at = all.indexOf(document.activeElement as HTMLButtonElement);
    all.at((at + step + all.length) % all.length)?.focus();
  };
  return (
    <>
      <button ref={button} type="button" aria-label={label} title={label} aria-haspopup="menu" popoverTarget={id} disabled={disabled} className={className}>{children}</button>
      <div
        ref={list}
        id={id}
        popover="auto"
        role="menu"
        aria-label={label}
        className="fixed inset-auto m-0 max-h-[70dvh] min-w-44 overflow-y-auto rounded-md border border-[#111] bg-[#3c3c3c] py-1 text-[13px] text-u-text shadow-xl max-lg:text-[15px]"
        onToggle={(e) => {
          if (e.newState !== "open") return;
          const box = list.current!;
          const r = button.current!.getBoundingClientRect();
          const below = window.innerHeight - r.bottom > box.offsetHeight + 8;
          box.style.left = `${Math.max(4, Math.min(r.left, window.innerWidth - box.offsetWidth - 4))}px`;
          box.style.top = `${below ? r.bottom + 2 : Math.max(4, r.top - box.offsetHeight - 2)}px`;
          focus(1);
        }}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); focus(e.key === "ArrowDown" ? 1 : -1); }
          e.stopPropagation();
        }}
      >
        {items.map((item, i) =>
          item === "-" ? <hr key={i} className="my-1 border-[#555]" />
          : "heading" in item ? <p key={i} className="px-3 pt-1.5 pb-0.5 text-xs text-u-dim">{item.heading}</p>
          : (
            <button key={i} type="button" role="menuitem" disabled={item.disabled} onClick={() => { list.current!.hidePopover(); item.onSelect(); }} className="flex w-full items-center gap-4 px-3 py-1 text-left outline-none hover:bg-u-pick focus:bg-u-pick disabled:opacity-40 max-lg:min-h-11">
              <span className="flex-1">{item.label}</span>{item.hint && <span className="text-xs text-u-dim">{item.hint}</span>}
            </button>
          ))}
      </div>
    </>
  );
}
