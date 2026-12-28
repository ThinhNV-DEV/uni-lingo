"use client";

import { useEffect, useId, useRef, type ReactNode, type RefObject } from "react";
import { UnityIcon, type UnityIconName } from "./unity-icon";

export type MenuItem = { label: ReactNode; icon?: UnityIconName; hint?: string; disabled?: boolean; onSelect: () => void } | "-" | { heading: string };

const look = "fixed inset-auto m-0 max-h-[70dvh] min-w-44 max-w-[calc(100vw-8px)] overflow-y-auto rounded-md border border-[#111] bg-[#3c3c3c] py-1 text-[13px] text-u-text shadow-xl outline-none max-lg:text-[15px]";

function moveFocus(list: HTMLElement, step: 1 | -1) {
  const all = [...list.querySelectorAll<HTMLButtonElement>("button:not(:disabled)")];
  const at = all.indexOf(document.activeElement as HTMLButtonElement);
  all.at(at < 0 && step < 0 ? -1 : (at + step) % all.length)?.focus();
}
/** Đặt menu ở `top`, hoặc lật lên trên `flip` khi bên dưới không đủ chỗ. */
function place(list: HTMLElement, left: number, top: number, flip: number) {
  const fits = window.innerHeight - top > list.offsetHeight + 4;
  list.style.left = `${Math.max(4, Math.min(left, window.innerWidth - list.offsetWidth - 4))}px`;
  list.style.top = `${fits ? top : Math.max(4, flip - list.offsetHeight)}px`;
}
function onArrows(e: React.KeyboardEvent<HTMLElement>) {
  if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); moveFocus(e.currentTarget, e.key === "ArrowDown" ? 1 : -1); }
  e.stopPropagation();
}

function Items({ items, onPick }: { items: MenuItem[]; onPick: () => void }) {
  return items.map((item, i) =>
    item === "-" ? <hr key={i} className="my-1 border-[#555]" />
    : "heading" in item ? <p key={i} className="truncate px-3 pt-1.5 text-left pb-0.5 text-xs text-u-dim">{item.heading}</p>
    : (
      <button key={i} type="button" role="menuitem" disabled={item.disabled} onClick={() => { onPick(); item.onSelect(); }} className="flex w-full items-center gap-4 px-3 py-1 text-left outline-none hover:bg-u-pick focus:bg-u-pick disabled:pointer-events-none disabled:opacity-40 max-lg:min-h-11">
        <span className="flex flex-1 items-center gap-2">{item.icon && <UnityIcon name={item.icon} />}{item.label}</span>{item.hint && <span className="text-xs text-u-dim max-lg:hidden">{item.hint}</span>}
      </button>
    ));
}

/** Nút mở menu thả xuống. Dùng popover của trình duyệt nên không bị cửa sổ cha cắt mất. */
export function Menu({ label, children, items, className = "", disabled }: { label: string; children: ReactNode; items: MenuItem[]; className?: string; disabled?: boolean }) {
  const id = useId();
  const button = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLDivElement>(null);
  return (
    <>
      <button ref={button} type="button" aria-label={label} title={label} aria-haspopup="menu" popoverTarget={id} disabled={disabled} className={className}>{children}</button>
      <div
        ref={list}
        id={id}
        popover="auto"
        role="menu"
        aria-label={label}
        className={look}
        onToggle={(e) => {
          if (e.newState !== "open") return;
          const r = button.current!.getBoundingClientRect();
          place(list.current!, r.left, r.bottom + 2, r.top - 2);
          moveFocus(list.current!, 1);
        }}
        onKeyDown={onArrows}
      >
        <Items items={items} onPick={() => list.current!.hidePopover()} />
      </div>
    </>
  );
}

export type MenuAt = { x: number; y: number; label: string; items: MenuItem[] };
/** Vị trí mở menu cho một lần bấm chuột phải, hoặc phím Menu trên bàn phím. */
export function menuAt(e: React.MouseEvent, label: string, items: MenuItem[]): MenuAt {
  e.preventDefault();
  e.stopPropagation();
  // Mở bằng bàn phím thì trình duyệt không cho tọa độ chuột
  const r = e.currentTarget.getBoundingClientRect();
  return e.clientX || e.clientY ? { x: e.clientX, y: e.clientY, label, items } : { x: r.left + 24, y: r.bottom, label, items };
}

/** Menu chuột phải. */
export function ContextMenu({ at, onClose }: { at: MenuAt | null; onClose: () => void }) {
  const list = useRef<HTMLDivElement>(null);
  return at && <OpenMenu key={`${at.label}.${at.x}.${at.y}`} at={at} list={list} onClose={onClose} />;
}
function OpenMenu({ at, list, onClose }: { at: MenuAt; list: RefObject<HTMLDivElement | null>; onClose: () => void }) {
  const close = useRef(onClose);
  useEffect(() => { close.current = onClose; });
  useEffect(() => {
    const box = list.current!;
    const before = document.activeElement as HTMLElement | null;
    // popover="auto" tự đóng khi nhả chuột phải trên macOS và Linux, nên ở đây tự lo việc đóng
    box.showPopover();
    place(box, at.x, at.y, at.y);
    box.focus();
    const outside = (e: Event) => { if (!box.contains(e.target as Node)) close.current(); };
    const leave = () => close.current();
    document.addEventListener("pointerdown", outside, true);
    document.addEventListener("wheel", outside, { capture: true, passive: true });
    window.addEventListener("resize", leave);
    window.addEventListener("blur", leave);
    return () => {
      document.removeEventListener("pointerdown", outside, true);
      document.removeEventListener("wheel", outside, true);
      window.removeEventListener("resize", leave);
      window.removeEventListener("blur", leave);
      if (!document.activeElement || document.activeElement === document.body) before?.focus();
    };
  }, [at, list]);
  return (
    <div
      ref={list}
      popover="manual"
      role="menu"
      tabIndex={-1}
      aria-label={at.label}
      className={look}
      onContextMenu={(e) => { e.preventDefault(); e.stopPropagation(); }}
      onKeyDown={(e) => { if (e.key === "Escape" || e.key === "Tab") { e.preventDefault(); onClose(); } onArrows(e); }}
    >
      <Items items={at.items} onPick={onClose} />
    </div>
  );
}
