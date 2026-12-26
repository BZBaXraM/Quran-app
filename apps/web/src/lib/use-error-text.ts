import { useTranslations } from "next-intl";
import { ClientError } from "./client";

export function useErrorText() {
  const t = useTranslations("errors");
  return (err: unknown) => {
    const code = err instanceof ClientError ? err.code : "INTERNAL";
    return t.has(code as "INTERNAL") ? t(code as "INTERNAL") : t("INTERNAL");
  };
}
