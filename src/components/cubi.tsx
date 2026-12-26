type Mood = "happy" | "sad" | "cheer";

/** Mascot Cubi: một khối lập phương robot. */
export function Cubi({ mood = "happy", className = "" }: { mood?: Mood; className?: string }) {
  return (
    <svg viewBox="0 0 160 170" className={className} role="img" aria-label="Cubi, robot hình khối lập phương">
      <ellipse cx="80" cy="160" rx="42" ry="6" fill="#000" opacity=".12" />
      <path d="M80 22V8" stroke="#4b3cc4" strokeWidth="5" strokeLinecap="round" />
      <circle cx="80" cy="8" r="7" fill="#ffc145" />
      <g stroke="#4b3cc4" strokeWidth="9" strokeLinecap="round" fill="none">
        <path d={mood === "cheer" ? "M26 78 10 52" : "M26 86 10 104"} />
        <path d={mood === "cheer" ? "M134 78l16-26" : "M134 86l16 18"} />
        <path d="M62 138v16M98 138v16" />
      </g>
      <path d="M80 20 138 46v64l-58 32-58-32V46z" fill="#6c5ce7" strokeLinejoin="round" stroke="#6c5ce7" strokeWidth="6" />
      <path d="M80 20 138 46 80 66 22 46z" fill="#a99eff" strokeLinejoin="round" stroke="#a99eff" strokeWidth="6" />
      <rect x="36" y="66" width="88" height="54" rx="18" fill="#211c3b" />
      {mood === "cheer" ? (
        <g stroke="#7ff0d0" strokeWidth="6" strokeLinecap="round" fill="none">
          <path d="M52 91q8-12 16 0M92 91q8-12 16 0" />
        </g>
      ) : (
        <g fill="#7ff0d0" className="animate-blink">
          <rect x="54" y="79" width="11" height="17" rx="5.5" />
          <rect x="95" y="79" width="11" height="17" rx="5.5" />
        </g>
      )}
      <path d={mood === "sad" ? "M70 110q10-8 20 0" : "M68 103q12 12 24 0"} stroke="#7ff0d0" strokeWidth="5" strokeLinecap="round" fill="none" />
    </svg>
  );
}

export function Logo({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2 text-2xl font-black text-brand-ink ${className}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/icon.svg" alt="" width={34} height={34} />
      UniLingo
    </span>
  );
}
