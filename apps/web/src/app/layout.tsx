import { APP_NAME } from "@oxu/shared";
import type { Metadata } from "next";
import { Noto_Sans } from "next/font/google";
import { getTranslations } from "next-intl/server";
import type { ReactNode } from "react";
import "./globals.css";

const notoSans = Noto_Sans({
  subsets: ["latin", "latin-ext"],
  variable: "--font-noto-sans",
});

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("home");
  return { title: APP_NAME, description: t("description") };
}

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="az" className={notoSans.variable}>
      <body className="font-sans antialiased">{children}</body>
    </html>
  );
}
