import type { ReactNode } from "react";
import { Shell } from "@/components/layout/Shell";

export default function ShellLayout({ children }: { children: ReactNode }) {
  return <Shell>{children}</Shell>;
}
