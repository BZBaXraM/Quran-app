import { useTranslations } from "next-intl";

export function QueryError({ onRetry }: { onRetry: () => void }) {
  const t = useTranslations("state");
  return (
    <div role="alert" className="flex flex-wrap items-center gap-3">
      <p>{t("errorTitle")}</p>
      <button type="button" className="button" onClick={onRetry}>
        {t("retry")}
      </button>
    </div>
  );
}
