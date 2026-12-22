import type { Metadata } from "next";
import { PartiesView } from "@/components/parties/PartiesView";

export const metadata: Metadata = {
  title: { absolute: "Watch Parties — Watch Together Online | FLIXTV" },
  description: "Search a film, start a BingeAPI watch room and watch in sync with friends on different devices.",
  alternates: { canonical: "/parties" },
};

export default function PartiesPage() {
  return <PartiesView />;
}
