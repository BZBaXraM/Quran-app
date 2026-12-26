import type { ReactNode } from "react";
import { BottomNav } from "@/components/bottom-nav";
import { Providers } from "@/components/providers";

export default function MainLayout({ children }: { children: ReactNode }) {
  return (
    <Providers>
      <main className="mx-auto max-w-3xl px-4 pt-6 pb-24">{children}</main>
      <BottomNav />
    </Providers>
  );
}
