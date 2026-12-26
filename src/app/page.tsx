import { CubiShape, Logo } from "@/components/art/cubi";
import { Prop, PropDefs } from "@/components/art/props";
import { ButtonLink } from "@/components/ui";
import { challenges } from "@/content/challenges";
import { allLessons, units } from "@/content/course";

/** Bậc thang bằng khối: nền, mặt trên sáng, mặt phải tối. */
function Block({ x, y, w, h, color }: { x: number; y: number; w: number; h: number; color: string }) {
  return (
    <g strokeLinejoin="round">
      <path d={`M${x} ${y}h${w}v${h}h${-w}Z`} fill={color} />
      <path d={`M${x + w} ${y}l26-16v${h}l-26 16Z`} fill={`color-mix(in srgb, ${color}, #1c1430 32%)`} />
      <path d={`M${x} ${y}l26-16h${w}l-26 16Z`} fill={`color-mix(in srgb, ${color}, white 45%)`} />
    </g>
  );
}

function Scene() {
  return (
    <svg viewBox="0 0 1440 900" preserveAspectRatio="xMidYMax slice" className="world-art absolute inset-0 size-full" aria-hidden>
      <defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#7fd0ee" /><stop offset="1" stopColor="#d9f2ee" /></linearGradient></defs>
      <rect width="1440" height="900" fill="url(#sky)" />
      <circle cx="1130" cy="190" r="66" fill="#fff" opacity=".45" /><circle cx="1130" cy="190" r="48" fill="#ffe08a" />
      <Prop name="cloud" x={220} y={250} s={1.5} /><Prop name="cloud" x={1290} y={330} s={1.2} flip /><Prop name="cloud" x={70} y={430} s={0.8} />
      <path d="M0 560c110-60 190-90 270-60 60-70 150-110 230-40 90-30 150 30 210 60 100-70 200-90 290-20 90-70 220-70 440 40v360H0Z" fill="#a9dccb" />
      <path d="M0 620h1440v280H0Z" fill="#4fb6d3" />
      <path d="M60 650h110M330 668h70M1130 652h130M960 676h60M1330 690h70M30 720h60" stroke="#fff" strokeWidth="5" strokeLinecap="round" opacity=".55" />
      <Prop name="boat" x={1290} y={690} s={0.9} /><Prop name="boat" x={150} y={690} s={0.6} flip />
      <path d="M110 900c10-120 190-190 420-210 250-22 610-10 780 210Z" fill="#f6e2b0" />
      <path d="M190 900c30-100 180-160 370-176 240-20 520 0 670 176Z" fill="#8ccf6a" />
      <path d="M860 740c180 22 300 72 370 160H900c60-50 40-110-40-160Z" fill="#6fb552" />
      <Prop name="windmill" x={395} y={775} s={1.35} /><Prop name="hut" x={290} y={850} s={1.15} />
      <Prop name="palm" x={215} y={880} s={1.5} /><Prop name="tree" x={500} y={775} s={0.9} />
      <Block x={760} y={742} w={92} h={66} color="#f2683c" /><Block x={852} y={682} w={92} h={126} color="#ffc53d" /><Block x={944} y={622} w={100} h={186} color="#38b6a5" />
      <Prop name="coin" x={822} y={722} s={1.1} /><Prop name="coin" x={914} y={662} s={1.1} /><Prop name="flag" x={1000} y={612} s={1.1} />
      <Prop name="bush" x={1085} y={818} s={1.1} /><Prop name="palm" x={1170} y={870} s={1.35} flip /><Prop name="rock" x={1070} y={880} />
      <g transform="translate(612 652) scale(1.12)"><CubiShape mood="cheer" /></g>
      <Prop name="flowers" x={560} y={868} s={1.3} /><Prop name="grass" x={840} y={868} s={1.3} /><Prop name="mushroom" x={470} y={872} s={1.1} /><Prop name="grass" x={400} y={890} s={1.4} />
    </svg>
  );
}

export default function Home() {
  return (
    <main>
      <PropDefs />
      <section className="relative isolate flex min-h-dvh flex-col items-center overflow-hidden px-5 pt-6">
        <div className="absolute inset-0 -z-10"><Scene /></div>
        <Logo className="text-[#2b2140] dark:text-white" />
        <div className="mt-[7dvh] max-w-2xl text-center text-[#2b2140] dark:text-white">
          <h1 className="text-[2.6rem] leading-[1.05] font-extrabold text-balance sm:text-6xl">Học Unity bằng cách làm game</h1>
          <p className="mx-auto mt-4 max-w-md text-lg font-semibold text-balance">Bài ngắn 5 phút, viết C# thật và thấy nhân vật chạy ngay trên trình duyệt.</p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <ButtonLink href="/learn" className="px-9 text-xl">Bắt đầu học</ButtonLink>
            <ButtonLink href="/workshop" tone="plain" className="px-6">Vào xưởng code</ButtonLink>
          </div>
        </div>
      </section>

      <section className="bg-[#2b2140] px-5 py-16 text-white">
        <div className="mx-auto max-w-5xl">
          <h2 className="max-w-xl text-4xl leading-tight font-extrabold text-balance">{units.length} vùng đất, {allLessons.length} bài học, {challenges.length} game nhỏ tự tay viết</h2>
          <ol className="mt-10 grid gap-x-8 gap-y-7 sm:grid-cols-2 lg:grid-cols-4">
            {units.map((u) => (
              <li key={u.number}>
                <p className="text-sm text-[#c9bfe0]">Chặng {u.number}, {u.world}</p>
                <h3 className="mt-0.5 text-xl font-bold">{u.title}</h3>
                <p className="mt-1 text-[15px] text-[#ded6ee]">{u.summary}</p>
              </li>
            ))}
          </ol>
          <ButtonLink href="/roadmap" tone="plain" className="mt-10">Xem đủ lộ trình</ButtonLink>
          <p className="mt-14 text-sm text-[#c9bfe0]">UniLingo là dự án độc lập, không liên kết với Unity Technologies hay Duolingo.</p>
        </div>
      </section>
    </main>
  );
}
