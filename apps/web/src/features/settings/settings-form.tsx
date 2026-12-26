"use client";

import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { useSession } from "@/features/account/session";
import { Choice, ReaderFields } from "./fields";
import { useSettings } from "./use-settings";

const NEW_CARDS = [0, 5, 10, 20, 30, 50];

export function SettingsForm() {
  const t = useTranslations("readerSettings");
  const titles = useTranslations("settings");
  const [settings, update] = useSettings();
  const { data: session } = useSession();
  // Списки поясов у Node.js и браузера разные, поэтому строим его только в браузере.
  const [timezones, setTimezones] = useState<string[]>([]);
  useEffect(() => setTimezones(Intl.supportedValuesOf("timeZone")), []);

  return (
    <>
      <section>
        <h2 className="mb-3 font-semibold text-lg">{titles("reading")}</h2>
        <ReaderFields settings={settings} onChange={update} />
      </section>
      <section>
        <h2 className="mb-3 font-semibold text-lg">{titles("appearance")}</h2>
        <Choice
          label={t("theme")}
          value={settings.theme}
          options={{ system: t("system"), light: t("light"), dark: t("dark") }}
          onChange={(theme) => update({ theme })}
        />
        {session && (
          <label className="mt-4 flex flex-col gap-1">
            <span className="text-muted text-sm">{t("newCards")}</span>
            <select
              className="field"
              value={settings.newCardsPerDay}
              onChange={(event) => update({ newCardsPerDay: Number(event.target.value) })}
            >
              {[...new Set([...NEW_CARDS, settings.newCardsPerDay])]
                .sort((a, b) => a - b)
                .map((count) => (
                  <option key={count}>{count}</option>
                ))}
            </select>
          </label>
        )}
        {session && (
          <label className="mt-4 flex flex-col gap-1">
            <span className="text-muted text-sm">{t("timezone")}</span>
            <select
              className="field"
              value={settings.timezone}
              onChange={(event) => update({ timezone: event.target.value })}
            >
              {[...new Set([settings.timezone, ...timezones])].map((zone) => (
                <option key={zone}>{zone}</option>
              ))}
            </select>
            <span className="text-muted text-sm">{t("timezoneHint")}</span>
          </label>
        )}
      </section>
    </>
  );
}
