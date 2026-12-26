import type { Metadata, Viewport } from "next";
import { JetBrains_Mono, Nunito } from "next/font/google";
import { STORAGE_KEY } from "@/lib/storage-key";
import "./globals.css";

const nunito = Nunito({ variable: "--font-nunito", subsets: ["latin", "vietnamese"] });
const code = JetBrains_Mono({ variable: "--font-code", subsets: ["latin", "vietnamese"] });

export const metadata: Metadata = {
  title: { default: "UniLingo: học Unity như chơi game", template: "%s | UniLingo" },
  description: "Học làm game Unity bằng tiếng Việt, mỗi ngày 5 phút. Viết C# thật và thấy nhân vật chạy ngay trên trình duyệt.",
};
export const viewport: Viewport = { width: "device-width", initialScale: 1 };

// Đặt giao diện tối trước khi vẽ để trang không nháy sáng
const themeScript = `try{document.documentElement.dataset.theme=JSON.parse(localStorage.getItem("${STORAGE_KEY}")).state.theme}catch{}`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="vi" className={`${nunito.variable} ${code.variable} antialiased`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="min-h-dvh font-sans">{children}</body>
    </html>
  );
}
