import { Code2, Flame, Gamepad2 } from "lucide-react";
import { Cubi, Logo } from "@/components/cubi";
import { ButtonLink } from "@/components/ui";

const points = [
  { icon: Gamepad2, title: "Vừa học vừa chơi", text: "8 chặng, mỗi bài khoảng 5 phút, cuối chặng có một mini game." },
  { icon: Code2, title: "Viết C# thật", text: "Gõ code, nhấn chạy, nhân vật di chuyển ngay. Không cần cài gì." },
  { icon: Flame, title: "Giữ nhịp mỗi ngày", text: "Streak, XP và ôn lại câu sai giúp bạn không bỏ dở giữa chừng." },
];

export default function Home() {
  return (
    <div className="mx-auto flex min-h-dvh max-w-5xl flex-col px-5 py-6">
      <Logo />
      <main className="flex flex-1 flex-col justify-center gap-12 py-10">
        <div className="grid items-center gap-8 md:grid-cols-2">
          <div className="flex justify-center">
            <Cubi className="animate-float w-44 md:w-80" mood="cheer" />
          </div>
          <div className="text-center md:text-left">
            <h1 className="text-4xl leading-tight font-black text-balance md:text-5xl">Làm game Unity đầu tiên của bạn</h1>
            <p className="mt-4 text-lg text-balance text-muted">Bắt đầu từ con số 0, mỗi ngày 5 phút, hoàn toàn bằng tiếng Việt.</p>
            <div className="mt-8 flex flex-col gap-3 md:max-w-sm">
              <ButtonLink href="/learn" className="text-lg">Bắt đầu</ButtonLink>
              <ButtonLink href="/workshop" tone="plain">Viết code thử ngay</ButtonLink>
            </div>
          </div>
        </div>
        <ul className="grid gap-6 md:grid-cols-3">
          {points.map(({ icon: Icon, title, text }) => (
            <li key={title} className="flex gap-4">
              <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-brand-soft text-brand-ink"><Icon /></span>
              <div><h2 className="font-extrabold">{title}</h2><p className="text-sm text-muted">{text}</p></div>
            </li>
          ))}
        </ul>
      </main>
      <footer className="text-center text-xs text-muted">UniLingo là dự án độc lập, không liên kết với Unity Technologies hay Duolingo.</footer>
    </div>
  );
}
