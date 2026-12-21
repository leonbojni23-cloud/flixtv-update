import type { Metadata } from "next";
import { SettingsView } from "@/components/settings/SettingsView";

export const metadata: Metadata = {
  title: { absolute: "Settings — Appearance, Playback & Data | FLIXTV" },
  description: "Manage your FLIXTV appearance, playback preferences and local browser data.",
  alternates: { canonical: "/settings" },
  robots: { index: false, follow: true },
};

export default function SettingsPage() {
  return <SettingsView />;
}
