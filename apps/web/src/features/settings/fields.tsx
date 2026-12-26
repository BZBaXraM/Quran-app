"use client";

import type { Settings, SettingsPatch } from "@oxu/shared";
import { useTranslations } from "next-intl";
import { useId } from "react";

type Props = { settings: Settings; onChange: (patch: SettingsPatch) => void };

export function ReaderFields({ settings, onChange }: Props) {
  const t = useTranslations("readerSettings");
  return (
    <div className="flex flex-col gap-4">
      <Choice
        label={t("mode")}
        value={settings.translitMode}
        options={{ full: t("full"), simple: t("simple") }}
        onChange={(translitMode) => onChange({ translitMode })}
      />
      <Choice
        label={t("visibility")}
        value={settings.translitVisibility}
        options={{ always: t("always"), tap: t("tap"), hidden: t("hidden") }}
        onChange={(translitVisibility) => onChange({ translitVisibility })}
      />
      <label className="flex min-h-11 items-center gap-3">
        <input
          type="checkbox"
          className="size-5 accent-accent"
          checked={settings.showTranslation}
          onChange={(event) => onChange({ showTranslation: event.target.checked })}
        />
        {t("translation")}
      </label>
      <label className="flex flex-col gap-1">
        {t("size", { size: settings.arabicSize })}
        <input
          type="range"
          min={24}
          max={48}
          step={2}
          className="h-11 accent-accent"
          value={settings.arabicSize}
          onChange={(event) => onChange({ arabicSize: Number(event.target.value) })}
        />
      </label>
    </div>
  );
}

type ChoiceProps<T extends string> = {
  label: string;
  value: T;
  options: Record<T, string>;
  onChange: (value: T) => void;
};

export function Choice<T extends string>({ label, value, options, onChange }: ChoiceProps<T>) {
  const name = useId();
  return (
    <fieldset>
      <legend className="mb-1 text-muted text-sm">{label}</legend>
      <div className="flex flex-wrap gap-2">
        {(Object.entries(options) as [T, string][]).map(([key, text]) => (
          <label
            key={key}
            className="button has-checked:border-accent has-checked:bg-highlight has-focus-visible:outline-2 has-focus-visible:outline-accent"
          >
            <input
              type="radio"
              name={name}
              className="accent-accent"
              checked={key === value}
              onChange={() => onChange(key)}
            />
            {text}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
