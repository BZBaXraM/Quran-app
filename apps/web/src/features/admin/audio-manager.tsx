"use client";

import { type AdminAudioList, HARAKAT, LETTER_SLUGS, type Letter } from "@oxu/shared";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Arabic } from "@/components/arabic";
import { PlayButton } from "@/features/lesson/play-button";
import { request } from "@/lib/client";
import { useErrorText } from "@/lib/use-error-text";

const MARKS = [["", ""], ...Object.entries(HARAKAT)] as [string, string][];

type Props = { letters: Letter[]; initial: AdminAudioList["assets"] };

export function AudioManager({ letters, initial }: Props) {
  const t = useTranslations("admin");
  const [assets, setAssets] = useState(initial);
  const urls = new Map(assets.map(({ key, url }) => [key, url]));
  return (
    <>
      <p className="mb-4 text-muted">
        {t("audioCount", { count: assets.length, total: letters.length * MARKS.length })}
      </p>
      <ul className="flex flex-col gap-4">
        {letters.map((letter) => (
          <li key={letter.id} className="rounded-xl border border-line bg-surface p-4">
            <h2 className="font-semibold">{letter.nameAz}</h2>
            <ul className="grid gap-3 sm:grid-cols-2">
              {MARKS.map(([haraka, sign]) => {
                const slug = LETTER_SLUGS[letter.id - 1];
                const key = haraka ? `syllable:${slug}:${haraka}` : `letter:${slug}`;
                return (
                  <li key={key} className="flex flex-wrap items-center gap-3">
                    <Arabic className="min-w-10">{letter.char + sign}</Arabic>
                    <Slot
                      assetKey={key}
                      name={haraka ? t(`harakat.${haraka as keyof typeof HARAKAT}`) : t("name")}
                      url={urls.get(key)}
                      onSaved={(list) => setAssets(list.assets)}
                    />
                  </li>
                );
              })}
            </ul>
          </li>
        ))}
      </ul>
    </>
  );
}

type SlotProps = {
  assetKey: string;
  name: string;
  url: string | undefined;
  onSaved: (list: AdminAudioList) => void;
};

function Slot({ assetKey, name, url, onSaved }: SlotProps) {
  const t = useTranslations("admin");
  const errorText = useErrorText();
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string>();

  const upload = async (file: File) => {
    setError(undefined);
    setIsSaving(true);
    const body = new FormData();
    body.set("key", assetKey);
    body.set("file", file);
    try {
      onSaved(await request<AdminAudioList>("POST", "/v1/admin/audio", { body }));
    } catch (err) {
      setError(errorText(err));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <>
      <span className="text-muted text-sm">{name}</span>
      {url && <PlayButton key={url} clip={{ url }} />}
      <label className="button has-focus-visible:outline-2 has-focus-visible:outline-accent">
        {isSaving ? t("uploading") : url ? t("replace") : t("upload")}
        <input
          type="file"
          accept="audio/mpeg,.mp3"
          className="sr-only"
          data-key={assetKey}
          disabled={isSaving}
          onChange={(event) => {
            const [file] = event.target.files ?? [];
            event.target.value = "";
            if (file) void upload(file);
          }}
        />
      </label>
      <p role="alert" className="w-full text-danger empty:hidden">
        {error && `${error} ${t("audioRules")}`}
      </p>
    </>
  );
}
