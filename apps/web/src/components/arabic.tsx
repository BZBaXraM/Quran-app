import type { ReactNode } from "react";

type ArabicProps = { children: ReactNode; as?: "span" | "p"; className?: string };

/** Единственный способ вывести арабский текст. Стиль и запреты: .arabic в globals.css. */
export function Arabic({ children, as: Tag = "span", className = "" }: ArabicProps) {
  return (
    <Tag lang="ar" dir="rtl" className={`arabic ${className}`}>
      {children}
    </Tag>
  );
}
