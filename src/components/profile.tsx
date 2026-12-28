"use client";

import { useEffect, useState } from "react";
import { challenges } from "@/content/challenges";
import { units } from "@/content/course";
import { refreshGames, useGames } from "@/lib/games";
import { useProgress } from "@/lib/progress";
import { AccountCard } from "./account-card";
import { Cubi, UNIT_HATS } from "./art/cubi";
import { Icon, type IconName } from "./art/icon";
import { StatChips, useStats } from "./shell";
import { Button, ButtonLink, Card, PageTitle } from "./ui";

export function Profile() {
  const p = useProgress();
  const { streak, xp } = useStats();
  const own = useGames((s) => s.games);
  useEffect(refreshGames, []);
  const [confirming, setConfirming] = useState(false);
  const unitsDone = units.filter((u) => u.lessons.every((l) => p.lessons[l.id] !== undefined)).length;
  const badges: { icon: IconName; name: string; how: string; got: boolean }[] = [
    { icon: "star", name: "Bước đầu tiên", how: "Xong 1 bài học", got: Object.keys(p.lessons).length >= 1 },
    { icon: "check", name: "Không tì vết", how: "Đạt 100% một bài", got: Object.values(p.lessons).includes(100) },
    { icon: "code", name: "Coder nhí", how: "Vượt 1 thử thách code", got: p.challenges.length >= 1 },
    { icon: "tool", name: "Chủ xưởng", how: `Vượt cả ${challenges.length} thử thách`, got: p.challenges.length >= challenges.length },
    { icon: "flame", name: "Giữ lửa", how: "Học 7 ngày liên tiếp", got: streak >= 7 },
    { icon: "bolt", name: "Chăm chỉ", how: "Đạt 100 XP", got: xp >= 100 },
    { icon: "map", name: "Nhà thám hiểm", how: "Xong trọn 1 chặng", got: unitsDone >= 1 },
    { icon: "crown", name: "Nhà làm game", how: "Xong cả 8 chặng", got: unitsDone === units.length },
  ];
  const games = challenges.filter((c) => p.challenges.includes(c.id));

  return (
    <>
      <PageTitle title="Hồ sơ" />
      <Card className="mb-6 flex flex-wrap items-center gap-6">
        <Cubi className="w-28" hat={UNIT_HATS[Math.min(unitsDone, 7)]} />
        <div className="min-w-60 flex-1 space-y-3">
          <AccountCard><StatChips /></AccountCard>
        </div>
      </Card>

      <h2 className="mb-3 text-xl font-bold">Huy hiệu</h2>
      <ul className="mb-8 grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-4">
        {badges.map(({ icon, name, how, got }) => (
          <li key={name} className={`text-center ${got ? "" : "text-muted"}`}>
            <span className={`mx-auto mb-2 grid size-20 rotate-[-4deg] place-items-center rounded-[26px_32px_24px_34px] ${got ? "bg-sun text-[#2b2140]" : "bg-line text-muted opacity-70"}`}><Icon name={icon} size={42} /></span>
            <p className="font-extrabold">{name}</p>
            <p className="text-sm text-muted">{got ? "Đã đạt" : how}</p>
          </li>
        ))}
      </ul>

      <h2 className="mb-3 text-xl font-bold">Góc game của tôi</h2>
      {own.length + games.length ? (
        <ul className="mb-8 space-y-2">
          {own.map((g) => (
            <li key={g.id} className="flex items-center justify-between gap-3 rounded-2xl border-2 border-line bg-card p-4 font-bold"><span className="min-w-0 wrap-anywhere">{g.name}</span><ButtonLink href={`/workshop?g=${g.id}`}>Mở</ButtonLink></li>
          ))}
          {games.map((g) => (
            <li key={g.id} className="flex items-center justify-between gap-3 rounded-2xl border-2 border-line bg-card p-4 font-bold">{g.title}<ButtonLink href={`/workshop?c=${g.id}`} tone="plain">Chơi lại</ButtonLink></li>
          ))}
        </ul>
      ) : (
        <Card className="mb-8">
          <p className="mb-4 text-muted">Vượt một thử thách, hoặc tự làm một scene trong Xưởng code để có game đầu tiên ở đây.</p>
          <ButtonLink href="/workshop">Mở Xưởng code</ButtonLink>
        </Card>
      )}

      {confirming ? (
        <Card>
          <p className="mb-4 font-bold">Xóa toàn bộ XP, streak và bài đã học? Không thể khôi phục.</p>
          <div className="flex flex-wrap gap-3">
            <Button tone="bad" onClick={() => { p.reset(); setConfirming(false); }}>Xóa tiến độ</Button>
            <Button tone="plain" onClick={() => setConfirming(false)}>Giữ lại</Button>
          </div>
        </Card>
      ) : (
        <button type="button" className="min-h-11 font-bold text-muted underline" onClick={() => setConfirming(true)}>Xóa tiến độ và học lại từ đầu</button>
      )}
    </>
  );
}
