"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { Icon } from "./icons";

// Panel и Təkrar добавятся вместе со своими экранами.
const ITEMS = [
  { href: "/kurs", icon: "course", label: "course" },
  { href: "/quran", icon: "book", label: "quran" },
  { href: "/elifba", icon: "letters", label: "alphabet" },
  { href: "/parametrler", icon: "settings", label: "settings" },
] as const;

export function BottomNav() {
  const t = useTranslations("nav");
  const pathname = usePathname();
  return (
    <nav
      aria-label={t("label")}
      className="fixed inset-x-0 bottom-0 z-20 border-line border-t bg-surface pb-[env(safe-area-inset-bottom)]"
    >
      <ul className="mx-auto flex h-16 max-w-3xl">
        {ITEMS.map(({ href, icon, label }) => {
          const isActive = pathname === href || pathname.startsWith(`${href}/`);
          return (
            <li key={href} className="flex-1">
              <Link
                href={href}
                aria-current={isActive ? "page" : undefined}
                className="flex h-full flex-col items-center justify-center gap-0.5 text-muted text-sm aria-[current]:font-semibold aria-[current]:text-accent"
              >
                <Icon name={icon} />
                {t(label)}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
