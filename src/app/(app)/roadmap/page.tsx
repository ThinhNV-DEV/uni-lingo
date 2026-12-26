import type { Metadata } from "next";
import { Roadmap } from "@/components/roadmap";

export const metadata: Metadata = { title: "Lộ trình" };
export default function Page() { return <Roadmap />; }
