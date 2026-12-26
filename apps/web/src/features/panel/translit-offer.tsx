"use client";

import type { TranslitOffer as Offer } from "@oxu/shared";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { useSettings } from "@/features/settings/use-settings";
import { request } from "@/lib/client";
import { useErrorText } from "@/lib/use-error-text";

/** Предлагает реже показывать транскрипцию. Сама настройку не меняет (раздел 6.3 ТЗ). */
export function TranslitOffer({ offer }: { offer: Offer }) {
  const t = useTranslations("panel");
  const errorText = useErrorText();
  const [, update] = useSettings();
  const [answer, setAnswer] = useState<"accepted" | "declined">();
  const [error, setError] = useState<string>();

  const decline = async () => {
    setError(undefined);
    try {
      await request("POST", "/v1/dashboard/declined-offer", { body: { offer } });
      setAnswer("declined");
    } catch (err) {
      setError(errorText(err));
    }
  };

  if (answer) {
    return (
      <p role="status" className="rounded-xl border border-line bg-surface p-4">
        {answer === "accepted" ? t("offerAccepted") : t("offerDeclined")}
      </p>
    );
  }
  return (
    <section className="flex flex-col gap-3 rounded-xl border border-accent bg-surface p-4">
      <h2 className="font-semibold text-lg">{t("offerTitle")}</h2>
      <p>{offer === "tap" ? t("offerTap") : t("offerHidden")}</p>
      <p className="flex flex-wrap gap-3">
        <button
          type="button"
          className="button-primary"
          onClick={() => {
            update({ translitVisibility: offer });
            setAnswer("accepted");
          }}
        >
          {t("offerAccept")}
        </button>
        <button type="button" className="button" onClick={decline}>
          {t("offerDecline")}
        </button>
      </p>
      <p role="alert" className="text-danger empty:hidden">
        {error}
      </p>
    </section>
  );
}
