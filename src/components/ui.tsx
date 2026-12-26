import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";

const tones = {
  brand: "bg-brand text-white border-brand-deep",
  good: "bg-good text-white border-good-deep",
  bad: "bg-bad text-white border-bad-deep",
  plain: "bg-card text-brand-ink border-line border-2",
};
type Tone = keyof typeof tones;

const buttonClass = (tone: Tone, className = "") =>
  `inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl border-b-4 px-5 pt-3 pb-2.5 text-center font-display text-[1.05rem] leading-tight font-bold transition-transform hover:brightness-105 active:translate-y-0.5 active:border-b-2 disabled:pointer-events-none disabled:border-line disabled:bg-line disabled:text-muted ${tones[tone]} ${className}`;

export function Button({ tone = "brand", className, ...props }: ComponentProps<"button"> & { tone?: Tone }) {
  return <button type="button" className={buttonClass(tone, className)} {...props} />;
}
export function ButtonLink({ tone = "brand", className, ...props }: ComponentProps<typeof Link> & { tone?: Tone }) {
  return <Link className={buttonClass(tone, className as string)} {...props} />;
}

export function Card({ className = "", ...props }: ComponentProps<"section">) {
  return <section className={`rounded-2xl border-2 border-line bg-card p-5 ${className}`} {...props} />;
}

export function Bar({ value, label, className = "bg-brand" }: { value: number; label: string; className?: string }) {
  const percent = Math.round(Math.min(1, Math.max(0, value)) * 100);
  return (
    <div role="progressbar" aria-label={label} aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100} className="h-3.5 w-full overflow-hidden rounded-full bg-line">
      <div className={`h-full rounded-full transition-[width] duration-300 ${className}`} style={{ width: `${percent}%` }} />
    </div>
  );
}

export function PageTitle({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <header className="mb-6">
      <h1 className="text-4xl leading-tight font-extrabold">{title}</h1>
      {children && <p className="mt-1 text-muted">{children}</p>}
    </header>
  );
}
