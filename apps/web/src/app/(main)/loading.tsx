import { useTranslations } from "next-intl";

const ROWS = ["a", "b", "c", "d", "e", "f"];

export default function Loading() {
  const t = useTranslations("state");
  return (
    <div role="status" className="flex flex-col gap-4">
      <span className="sr-only">{t("loading")}</span>
      <div className="skeleton h-9 w-1/2" />
      {ROWS.map((row) => (
        <div key={row} className="skeleton h-20" />
      ))}
    </div>
  );
}
