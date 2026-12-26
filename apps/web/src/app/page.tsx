import { APP_NAME } from "@oxu/shared";
import { useTranslations } from "next-intl";

export default function HomePage() {
  const t = useTranslations("home");
  return (
    <main className="mx-auto flex min-h-dvh max-w-xl flex-col justify-center gap-4 px-6 py-12">
      <p className="font-semibold text-accent">{APP_NAME}</p>
      <h1 className="text-3xl font-semibold leading-tight">{t("title")}</h1>
      <p className="text-lg text-muted">{t("description")}</p>
    </main>
  );
}
