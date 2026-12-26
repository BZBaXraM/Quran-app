import type { ReactNode } from "react";
import { BottomNav } from "@/components/bottom-nav";

export default function MainLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <main className="mx-auto max-w-3xl px-4 pt-6 pb-24">{children}</main>
      <BottomNav />
    </>
  );
}
