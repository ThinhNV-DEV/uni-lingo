export type Mood = "happy" | "sad" | "cheer";
export type Hat = "propeller" | "leaf" | "band" | "wool" | "pixel" | "headphones" | "hardhat" | "space";

/** Mũ của Cubi theo từng chặng. */
export const UNIT_HATS: Hat[] = ["propeller", "leaf", "band", "wool", "pixel", "headphones", "hardhat", "space"];

const hats: Record<Hat, React.ReactNode> = {
  propeller: <>
    <path d="M46 43c3-22 58-26 66-2-18 9-48 11-66 2Z" fill="#ffc53d" /><path d="M78 26c18-1 31 5 34 15-10 5-22 7-33 7Z" fill="#f2683c" />
    <path d="M78 25V15" stroke="#2b2140" strokeWidth="4" /><path d="M78 14c-9-8-25-8-27-2 3 6 17 7 27 2Zm0 0c9-7 25-6 27 0-4 6-18 6-27 0Z" fill="#38b6a5" /><circle cx="78" cy="14" r="4" fill="#2b2140" />
  </>,
  leaf: <><path d="M76 40c-3-14-2-20 4-27" stroke="#3d7a3a" strokeWidth="5" strokeLinecap="round" fill="none" /><path d="M80 15c10-16 34-14 42-5-8 13-30 17-42 5Z" fill="#6cbf4b" /><path d="M78 22C66 8 46 13 41 22c10 10 28 11 37 0Z" fill="#4f9f3f" /></>,
  band: <><path d="m19 52 86 9v11l-86-9Z" fill="#f2683c" /><path d="m105 61 34-12v11l-34 12Z" fill="#c74a25" /><path d="M20 55 5 48l3 12-10 5 22 1Z" fill="#f2683c" /></>,
  wool: <><path d="M36 45c-1-36 80-42 88-5-26 14-62 15-88 5Z" fill="#e4486a" /><path d="M31 41c30 11 66 10 98-4l2 11c-32 14-68 15-101 5Z" fill="#fff" /><circle cx="79" cy="13" r="10" fill="#fff" /></>,
  pixel: <path d="M44 44V32h12V20h48v12h12v10H92v6H56v-4Z" fill="#e4486a" />,
  headphones: <><path d="M21 76C16 12 134 6 138 70" fill="none" stroke="#2b2140" strokeWidth="8" /><rect x="8" y="66" width="19" height="34" rx="9" fill="#ffc53d" /><rect x="131" y="58" width="16" height="32" rx="8" fill="#d99a12" /></>,
  hardhat: <><path d="M38 42c2-32 76-36 82-4-20 10-60 13-82 4Z" fill="#ffc53d" /><path d="M72 14c6-2 14-2 19-1l2 33H75Z" fill="#ffe08a" /><path d="M26 42c34 10 72 9 104-4l4 7c-32 15-76 17-112 6Z" fill="#e8a81c" /></>,
  space: <><path d="M8 92C0 18 58-2 92 4c46 8 66 60 52 112" fill="#bfeaf5" opacity=".45" /><path d="M24 50C32 26 52 14 70 13" stroke="#fff" strokeWidth="6" strokeLinecap="round" fill="none" opacity=".9" /></>,
};

const eyes: Record<Mood, React.ReactNode> = {
  happy: <g className="animate-blink"><ellipse cx="45" cy="84" rx="10" ry="12.5" fill="#fff" /><ellipse cx="79" cy="87" rx="11.5" ry="14" fill="#fff" /><circle cx="48" cy="86" r="5.8" fill="#2b2140" /><circle cx="83" cy="89" r="6.5" fill="#2b2140" /><circle cx="50" cy="83.5" r="2" fill="#fff" /><circle cx="85.5" cy="86" r="2.3" fill="#fff" /></g>,
  cheer: <path d="M36 88c4-10 14-10 18 1M69 91c4-11 16-11 21 1" fill="none" stroke="#2b2140" strokeWidth="5.5" strokeLinecap="round" />,
  sad: <><ellipse cx="45" cy="87" rx="10" ry="11" fill="#fff" /><ellipse cx="79" cy="90" rx="11" ry="12" fill="#fff" /><circle cx="43" cy="91" r="5.5" fill="#2b2140" /><circle cx="76" cy="95" r="6" fill="#2b2140" /><path d="m34 75 17-5M91 79l-17-7" stroke="#2b2140" strokeWidth="4.5" strokeLinecap="round" /></>,
};
const mouths: Record<Mood, React.ReactNode> = {
  happy: <path d="M50 107c8 7 18 8 26 2" fill="none" stroke="#2b2140" strokeWidth="4.5" strokeLinecap="round" />,
  cheer: <><path d="M46 102c10 3 22 4 33 3-1 23-31 22-33-3Z" fill="#2b2140" /><path d="M52 116c7-5 15-4 20 1-6 6-15 6-20-1Z" fill="#ff7f8a" /></>,
  sad: <path d="M50 116c6-8 17-8 24-1" fill="none" stroke="#2b2140" strokeWidth="4.5" strokeLinecap="round" />,
};

/** Hình Cubi không kèm thẻ svg, để đặt vào tranh lớn. Khung 160 × 180, chân ở y = 172. */
export function CubiShape({ mood = "happy", hat = "propeller" }: { mood?: Mood; hat?: Hat }) {
  const up = mood === "cheer";
  return (
    <>
      <path d="M22 171c18-9 104-10 132-2-10 11-118 13-132 2Z" fill="#2b2140" opacity=".2" />
      <g stroke="#3f31a8" strokeWidth="9" strokeLinecap="round" fill="none">
        <path d="M50 138c1 9 0 15-2 24M92 142c0 9 1 14 3 22" />
        <path d={up ? "M136 90c14-6 18-20 16-33" : "M136 92c13 4 17 14 13 26"} />
      </g>
      <path d="M31 169c-2-11 24-12 25 0ZM80 172c0-12 27-12 29 0Z" fill="#f2683c" /><path d="M30 168h27v4H30ZM79 171h31v4H79Z" fill="#fff" />
      <g strokeWidth="7" strokeLinejoin="round">
        <path d="m22 49 82 9-1 82-80-10Z" fill="#7566f0" stroke="#7566f0" />
        <path d="m104 58 32-13 1 75-34 20Z" fill="#4a3bbd" stroke="#4a3bbd" />
        <path d="m22 49 36-14 78 10-32 13Z" fill="#a79bff" stroke="#a79bff" />
      </g>
      <path d="m27 125 7-9 8 11M96 66l4 9 1-8" fill="none" stroke="#5a4bd4" strokeWidth="3" strokeLinecap="round" />
      <path d="M31 103c4-3 9-2 11 1-3 4-9 3-11-1ZM84 110c4-3 11-2 13 2-4 4-11 2-13-2Z" fill="#ff8fa3" />
      {hats[hat]}
      {eyes[mood]}
      {mouths[mood]}
      <path d={up ? "M22 96C8 88 4 74 6 60" : "M22 98c-12 4-16 12-14 24"} stroke="#5a4bd4" strokeWidth="9" strokeLinecap="round" fill="none" />
      <circle cx={up ? 6 : 8} cy={up ? 57 : 124} r="7.5" fill="#fff" /><circle cx={up ? 152 : 149} cy={up ? 54 : 120} r="7" fill="#fff" />
    </>
  );
}

export function Cubi({ className = "", ...props }: { mood?: Mood; hat?: Hat; className?: string }) {
  return <svg viewBox="-6 0 172 180" className={className} role="img" aria-label="Cubi"><CubiShape {...props} /></svg>;
}

export function Logo({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2 font-display text-[1.7rem] leading-none font-extrabold ${className}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/icon.svg" alt="" width={36} height={36} />
      UniLingo
    </span>
  );
}
