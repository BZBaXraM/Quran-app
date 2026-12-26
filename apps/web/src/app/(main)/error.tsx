"use client";

import { useTranslations } from "next-intl";

export default function ErrorPage({ retry }: { retry: () => void }) {
  const t = useTranslations("state");
  return (
    <div role="alert" className="flex flex-col items-start gap-4 py-12">
      <h1 className="font-semibold text-2xl">{t("errorTitle")}</h1>
      <p className="text-muted">{t("errorText")}</p>
      <button type="button" className="button-primary" onClick={retry}>
        {t("retry")}
      </button>
    </div>
  );
}
