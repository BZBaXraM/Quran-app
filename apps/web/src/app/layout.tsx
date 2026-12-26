import { APP_NAME } from "@oxu/shared";
import type { Metadata } from "next";
import localFont from "next/font/local";
import { NextIntlClientProvider } from "next-intl";
import { getTranslations } from "next-intl/server";
import type { ReactNode } from "react";
import "./globals.css";

// Свой поднабор: в наборах latin и latin-ext от Google Fonts нет U+0331 (буква s̱).
const notoSans = localFont({
  src: "../fonts/NotoSans.woff2",
  weight: "400 700",
  variable: "--font-noto-sans",
});
const amiriQuran = localFont({
  src: "../fonts/AmiriQuran.woff2",
  weight: "400",
  variable: "--font-amiri-quran",
});

// До первой отрисовки, иначе тёмная тема мигнёт светлой. Ключ тот же, что в features/settings/store.ts.
const THEME_SCRIPT = `try{document.documentElement.dataset.theme=JSON.parse(localStorage.getItem("oxu.reader")).theme||"system"}catch{}`;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("home");
  return {
    title: { default: APP_NAME, template: `%s | ${APP_NAME}` },
    description: t("description"),
  };
}

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="az"
      className={`${notoSans.variable} ${amiriQuran.variable}`}
      suppressHydrationWarning
    >
      <head>
        {/* biome-ignore lint/security/noDangerouslySetInnerHtml: постоянная строка из этого файла */}
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="font-sans antialiased">
        <NextIntlClientProvider>{children}</NextIntlClientProvider>
      </body>
    </html>
  );
}
