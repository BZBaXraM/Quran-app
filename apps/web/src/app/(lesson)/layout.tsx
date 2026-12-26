import type { ReactNode } from "react";
import { Providers } from "@/components/providers";

/** Урок идёт на весь экран, без нижнего меню. */
export default function LessonLayout({ children }: { children: ReactNode }) {
  return <Providers>{children}</Providers>;
}
