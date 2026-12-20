import type { Metadata } from "next";
import { LinesView } from "@/components/lines/LinesView";

export const metadata: Metadata = {
  title: { absolute: "Free IPTV Line — Demo Activation | BoredFlix" },
  description:
    "Generate a sample IPTV line code for the companion ZapMate player. Educational demo only — no real channels or subscriptions are provided.",
  alternates: { canonical: "/lines" },
};

export default function LinesPage() {
  return <LinesView />;
}
