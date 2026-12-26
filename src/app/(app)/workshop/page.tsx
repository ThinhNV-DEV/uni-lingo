import type { Metadata } from "next";
import { Suspense } from "react";
import { PageTitle } from "@/components/ui";
import { Workshop } from "@/components/workshop/workshop";

export const metadata: Metadata = { title: "Xưởng code" };
export default function Page() {
  return <Suspense fallback={<PageTitle title="Xưởng code">Đang mở xưởng...</PageTitle>}><Workshop /></Suspense>;
}
