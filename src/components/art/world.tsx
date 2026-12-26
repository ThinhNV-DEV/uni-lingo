import { Prop, type PropName } from "./props";

export type World = { ground: string; patch: string; road: string; edge: string; props: PropName[] };

/** Màu đất và đạo cụ của từng chặng, theo thứ tự chặng 1 đến 8. */
export const WORLDS: World[] = [
  { ground: "#8ccf6a", patch: "#7cc159", road: "#f6e2b0", edge: "#f3dda3", props: ["palm", "hut", "rock", "umbrella", "palm", "bush", "grass", "flowers"] },
  { ground: "#4d9e5c", patch: "#418d50", road: "#dcc48f", edge: "#6fb871", props: ["tree", "letterBrace", "pine", "mushroom", "tree", "letterSemi", "pine", "letterIf", "grass"] },
  { ground: "#b9d65c", patch: "#a8c74a", road: "#fbeec4", edge: "#d3e88a", props: ["windmill", "bush", "signpost", "flowers", "tree", "bush", "grass", "rock"] },
  { ground: "#dfe8f6", patch: "#cddaee", road: "#b9a994", edge: "#ffffff", props: ["peak", "snowpine", "snowman", "snowpine", "rock", "peak", "snowpine"] },
  { ground: "#7fd1c0", patch: "#6cc2b0", road: "#ffe9a8", edge: "#a6e6d9", props: ["pixTree", "pixCastle", "pixBlock", "pixCactus", "pixTree", "pixBlock"] },
  { ground: "#f3b6a0", patch: "#eaa58d", road: "#6d5b7e", edge: "#ffd3c2", props: ["tower", "lamp", "block2", "bigButton", "speaker", "tower", "lamp", "block2"] },
  { ground: "#d8b98d", patch: "#ccaa7a", road: "#8a7f94", edge: "#ecd4b0", props: ["gear", "crate", "crane", "barrel", "crate", "gear", "barrel"] },
  { ground: "#6a5a9e", patch: "#5d4d90", road: "#cabdf0", edge: "#8a7abf", props: ["rocket", "crater", "dome", "planet", "star", "crater", "star"] },
];
const SEA: Pick<World, "ground"> & { road?: string } = { ground: "#55bfdc" };

export const STOP_GAP = 176;
export const FIRST_STOP = 256;
const OFFSETS = [0, 62, 84, 10, -72, -14];
export const stopX = (i: number, side: number) => OFFSETS[i] * side;
export const stopY = (i: number) => FIRST_STOP + i * STOP_GAP;
export const worldHeight = (stops: number) => stopY(stops - 1) + 150;

function random(seed: number) {
  let s = seed * 2654435761;
  return () => {
    s = Math.imul(s ^ (s >>> 15), 2246822519) + 1;
    return ((s ^ (s >>> 13)) >>> 0) / 4294967296;
  };
}

/** Rải đạo cụ quanh con đường: gần đường đặt tay cho khỏi che nhãn, xa thì rải ngẫu nhiên cố định. */
function scatter(world: World, index: number, side: number, height: number) {
  const next = random(index + 7);
  const spots: { x: number; y: number; s: number }[] = [
    { x: -150, y: 330, s: 0.8 }, { x: -122, y: 480, s: 0.95 }, { x: -100, y: 640, s: 0.8 }, { x: 142, y: 870, s: 0.95 },
    { x: -150, y: 790, s: 0.75 }, { x: 112, y: 1030, s: 0.85 },
  ].map((p) => ({ ...p, x: p.x * side }));
  for (const column of [240, 330, 440, 560, 690])
    for (const sign of [-1, 1])
      for (let y = 235 + (column % 90); y < height - 20; y += 150) if (next() > 0.18) spots.push({ x: sign * (column + next() * 60 - 30), y: y + next() * 90 - 45, s: 0.8 + next() * 0.5 });
  return spots.filter((p) => p.y < height - 10).sort((a, b) => a.y - b.y).map((p, i) => ({ ...p, name: world.props[(i * 3 + Math.floor(next() * 3)) % world.props.length], flip: next() > 0.7 }));
}

const n = (value: number) => Math.round(value * 10) / 10;

export function WorldArt({ index, side, stops }: { index: number; side: number; stops: number }) {
  const world = WORLDS[index];
  const above = WORLDS[index - 1] ?? SEA;
  const height = worldHeight(stops);
  const points = Array.from({ length: stops }, (_, i) => [stopX(i, side), stopY(i) + 14]);
  let road = "M0 62";
  let [x, y] = [0, 62];
  for (const [px, py] of [...points, [0, height]]) {
    const bend = (py - y) / 2;
    road += `C${x} ${y + bend} ${px} ${py - bend} ${px} ${py}`;
    [x, y] = [px, py];
  }
  const shore = "M-760 58C-640 20-560 74-430 50S-240 12-120 40 90 78 220 44 420 18 520 52 690 70 760 34";
  return (
    <svg viewBox={`-750 0 1500 ${height}`} width="1500" height={height} aria-hidden className="world-art pointer-events-none absolute top-0 left-1/2 max-w-none -translate-x-1/2">
      <rect x="-750" width="1500" height={height} fill={above.ground} />
      {index === 0 && <><path d="M-690 16h60M-480 26h44M-300 10h70M170 12h54M380 14h70M600 18h50" stroke="#fff" strokeWidth="5" strokeLinecap="round" opacity=".6" /></>}
      {above.road && <><path d="M5 0V84" stroke="#1c1430" strokeOpacity=".14" strokeWidth="58" /><path d="M0 0V84" stroke={above.road} strokeWidth="50" /></>}
      <path d={`${shore}V${height}H-760Z`} fill={world.edge} />
      <path d={`${shore}V${height}H-760Z`} transform="translate(0 20)" fill={world.ground} />
      <g fill={world.patch}>
        <path d={`M${-330 * side} 330c70-50 190-30 200 30s-90 90-170 70-90-60-30-100Z`} />
        <path d={`M${60 * side} 660c90-40 260-20 270 50s-150 80-240 50-100-70-30-100Z`} />
        <path d="M-700 560c80-50 210-30 200 40s-130 80-190 50-70-60-10-90ZM430 260c90-50 230-10 210 60s-150 70-210 40-60-70 0-100Z" />
      </g>
      <path d={road} fill="none" stroke="#1c1430" strokeOpacity=".14" strokeWidth="58" transform="translate(5 7)" />
      <path d={road} fill="none" stroke={world.road} strokeWidth="50" />
      <path d={road} fill="none" stroke="#fff" strokeOpacity=".55" strokeWidth="5" strokeLinecap="round" strokeDasharray="1 20" />
      {scatter(world, index, side, height).map((p, i) => <Prop key={i} name={p.name} x={n(p.x)} y={n(p.y)} s={n(p.s)} flip={p.flip && !p.name.startsWith("letter")} />)}
    </svg>
  );
}
