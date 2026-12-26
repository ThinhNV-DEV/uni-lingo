"use client";

import { Award, Bug, Code2, Flame, Star, Trophy } from "lucide-react";
import { useState } from "react";
import { challenges } from "@/content/challenges";
import { useProgress } from "@/lib/progress";
import { Cubi } from "./cubi";
import { StatChips, useStats } from "./shell";
import { Button, ButtonLink, Card, PageTitle } from "./ui";

export function Profile() {
  const p = useProgress();
  const { streak, xp } = useStats();
  const [confirming, setConfirming] = useState(false);
  const badges = [
    { icon: Star, name: "Bước đầu tiên", how: "Xong 1 bài học", got: Object.keys(p.lessons).length >= 1 },
    { icon: Award, name: "Không tì vết", how: "Đạt 100% một bài", got: Object.values(p.lessons).includes(100) },
    { icon: Code2, name: "Coder nhí", how: "Vượt 1 thử thách code", got: p.challenges.length >= 1 },
    { icon: Trophy, name: "Chủ xưởng", how: `Vượt cả ${challenges.length} thử thách`, got: p.challenges.length >= challenges.length },
    { icon: Flame, name: "Giữ lửa", how: "Học 7 ngày liên tiếp", got: streak >= 7 },
    { icon: Bug, name: "Chăm chỉ", how: "Đạt 100 XP", got: xp >= 100 },
  ];
  const games = challenges.filter((c) => p.challenges.includes(c.id));

  return (
    <>
      <PageTitle title="Hồ sơ" />
      <Card className="mb-6 flex flex-wrap items-center gap-6">
        <Cubi className="w-24" />
        <div className="min-w-60 flex-1 space-y-3">
          <p className="text-xl font-black">Học viên khách</p>
          <StatChips />
          <p className="text-sm text-muted">Tiến độ đang lưu trong trình duyệt này. Xóa dữ liệu trình duyệt sẽ mất tiến độ.</p>
        </div>
      </Card>

      <h2 className="mb-3 text-xl font-black">Huy hiệu</h2>
      <ul className="mb-8 grid grid-cols-2 gap-3 sm:grid-cols-3">
        {badges.map(({ icon: Icon, name, how, got }) => (
          <li key={name} className={`rounded-2xl border-2 p-4 text-center ${got ? "border-transparent bg-brand-soft" : "border-dashed border-line text-muted"}`}>
            <Icon size={34} className={`mx-auto mb-2 ${got ? "text-brand-ink" : ""}`} />
            <p className="font-extrabold">{name}</p>
            <p className="text-sm text-muted">{got ? "Đã đạt" : how}</p>
          </li>
        ))}
      </ul>

      <h2 className="mb-3 text-xl font-black">Góc game của tôi</h2>
      {games.length ? (
        <ul className="mb-8 space-y-2">
          {games.map((g) => (
            <li key={g.id} className="flex items-center justify-between gap-3 rounded-2xl border-2 border-line bg-card p-4 font-bold">{g.title}<ButtonLink href={`/workshop?c=${g.id}`} tone="plain">Chơi lại</ButtonLink></li>
          ))}
        </ul>
      ) : (
        <Card className="mb-8">
          <p className="mb-4 text-muted">Vượt một thử thách trong Xưởng code để có game đầu tiên ở đây.</p>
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
