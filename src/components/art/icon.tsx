/** Bộ icon riêng: mảng đặc hai sắc độ, cạnh hơi lệch như cắt giấy. */
const shapes = {
  flame: <><path d="M12.6 1.5c.6 3.6 6.9 6.2 6.9 12.6a7.6 7.6 0 0 1-15.1.3c-.1-3.2 1.7-5 2.9-7.2.6 1.3 1.2 2 2.1 2.6.2-3.3 1-6 3.2-8.3Z" /><path d="M12.3 12.2c.4 1.8 3 2.6 2.9 5.3a3.2 3.2 0 0 1-6.4.1c0-2.2 2.1-2.8 3.5-5.4Z" fill="#fff" opacity=".55" /></>,
  bolt: <><path d="M14.2 1.3 4 13.6l6.6.7L8.9 22.8 20 9.9l-6.9-.5Z" /><path d="M14.2 1.3 4 13.6l3.3.4Z" fill="#fff" opacity=".35" /></>,
  heart: <><path d="M12.2 21.4C5.4 16.6 1.7 13 1.9 8.3 2.2 3.2 8.7.8 12 6c3-5.3 9.6-3.5 10.1 1.7.4 4.9-3.4 8.7-9.9 13.7Z" /><path d="M5 8.3c.2-1.5 1-2.4 2.4-2.7" stroke="#fff" strokeWidth="1.9" strokeLinecap="round" fill="none" opacity=".7" /></>,
  map: <><path d="m1.8 5.6 6.4-2.7v15.7l-6.4 2.8Z" /><path d="m8.2 2.9 7.3 3v15.6l-7.3-2.9Z" opacity=".5" /><path d="m15.5 5.9 6.7-2.7v15.5l-6.7 2.8Z" /></>,
  route: <><path d="M6 20.5h8.5a4 4 0 0 0 0-8h-5a3.7 3.7 0 0 1 0-7.3H17" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" opacity=".5" /><circle cx="5.2" cy="20" r="3.3" /><path d="M16.2 1.2 22.8 5l-6.6 4Z" /></>,
  code: <><path d="M2 4.7 21.6 3.3l.8 16.4L2.3 21Z" opacity=".35" /><path d="m9.3 8.3-4 3.9 4.2 3.7M14.7 8l4.2 3.7-3.9 4.1" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" /></>,
  gym: <><path d="M6.5 10.3h11v3.6h-11Z" opacity=".5" /><path d="M4.3 5h4v14.2h-4ZM15.7 4.8h4.1v14.3h-4.1ZM1.2 8.7h2.3v7H1.2ZM20.7 8.6h2.2v7.1h-2.2Z" /></>,
  user: <><path d="M3 22c.3-5.3 3.7-8 9.1-8s8.7 2.7 8.9 8Z" opacity=".5" /><path d="M7 7.3 12.2 2l5.1 5-5.2 5.6Z" strokeWidth="2.6" stroke="currentColor" strokeLinejoin="round" /></>,
  lock: <><path d="M7.2 11V7.3a4.9 4.9 0 0 1 9.7 0V11" fill="none" stroke="currentColor" strokeWidth="3" /><path d="M3.9 10.4 20 10l.5 11.3-16.3.6Z" /></>,
  check: <path d="m3.7 12.8 5.4 5.5L20.5 5.2" fill="none" stroke="currentColor" strokeWidth="4.6" strokeLinecap="round" strokeLinejoin="round" />,
  star: <><path d="m12.1 1.6 3 6.8 7.3.6-5.6 5 1.9 7.3-6.6-4-6.3 4.2 1.6-7.4-5.7-4.8 7.4-.8Z" /><path d="m12.1 1.6.1 15.7-6.4 4.2 1.6-7.4-5.7-4.8 7.4-.8Z" fill="#fff" opacity=".3" /></>,
  crown: <><path d="m2 6.2 5.5 4.5L12 2.6l4.7 8 5.5-4.8-2.3 12.8H4.2Z" /><path d="m4.2 18.6 15.7.1-.4 3H4.7Z" opacity=".55" /></>,
  play: <path d="M6.2 3.1c0-1 1-1.6 1.9-1.1l13 8.5c.9.6.9 1.9 0 2.4l-13.3 9c-.8.5-1.8 0-1.8-1Z" />,
  tool: <><path d="m13.3 9.6 1.9 1.7L6.5 21.7c-2 2-5.1-.8-3.2-3Z" opacity=".5" /><path d="M10.3 6.2 16.2 1.3l6.2 5.3-2.3 2.5-1.7-.8-3.5 4Z" /></>,
  bug: <><path d="M4 8.5 7.5 11M20 8.3 16.5 11M2.5 14.7h4M21.5 14.5h-4M4.3 21l3.5-3M19.7 20.8l-3.5-3" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" /><path d="M6.3 13.5c0-9 11.4-9 11.4 0s-11.4 10.5-11.4 0Z" /><path d="M8.3 6.6a3.8 3.8 0 0 1 7.4 0Z" opacity=".5" /></>,
};
export type IconName = keyof typeof shapes;

export function Icon({ name, size = 24, label, className }: { name: IconName; size?: number; label?: string; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="currentColor" className={`shrink-0 ${className ?? ""}`} role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
      {shapes[name]}
    </svg>
  );
}
