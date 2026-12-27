import type { Ayah } from "@oxu/shared";
import { useTranslations } from "next-intl";
import { Arabic } from "@/components/arabic";
import { Icon } from "@/components/icons";
import { Translit } from "@/components/translit";

/**
 * Серверный компонент. Нажатия ловит Reader по атрибутам data-word, data-play и data-tafsir:
 * так в суре 2 нет шести тысяч клиентских компонентов.
 */
export function AyahView({ surahId, ayah }: { surahId: number; ayah: Ayah }) {
  const t = useTranslations("reader");
  const { number, words, translation, translitReviewed, audio } = ayah;
  return (
    <li
      id={`ayah-${number}`}
      data-ayah={number}
      className="ayah rounded-xl border border-line bg-surface p-4"
    >
      <div className="flex min-h-11 items-center gap-3 text-muted text-sm">
        <a href={`#ayah-${number}`} className="inline-flex min-h-11 items-center tabular-nums">
          {surahId}:{number}
        </a>
        {!translitReviewed && <span className="translit-note">{t("unreviewed")}</span>}
        <button
          type="button"
          data-bookmark={ayah.id}
          aria-pressed="false"
          aria-label={t("bookmark", { number })}
          className="bookmark ms-auto inline-flex size-11 items-center justify-center rounded-full text-accent"
        >
          <span className="bookmark-off">
            <Icon name="bookmark" />
          </span>
          <span className="bookmark-on">
            <Icon name="bookmarked" />
          </span>
        </button>
        {audio && (
          <button
            type="button"
            data-play={number}
            aria-label={t("playAyah", { number })}
            className="inline-flex size-11 items-center justify-center rounded-full text-accent"
          >
            <Icon name="play" />
          </button>
        )}
      </div>
      <div dir="rtl" className="flex flex-wrap gap-y-2">
        {words.map((word, i) => (
          <button
            key={word.id}
            type="button"
            className="word"
            data-word={`${number}:${word.position}`}
            tabIndex={i === 0 ? 0 : -1}
          >
            <Arabic>
              {[word.leadingMark, word.text, word.trailingMark].filter(Boolean).join(" ")}
            </Arabic>
            <Translit full={word.translitFull} simple={word.translitSimple} />
          </button>
        ))}
      </div>
      {translation && (
        <div className="translation mt-3 border-line border-t pt-3">
          <p>{translation.text}</p>
          {translation.footnotes && (
            <details className="mt-1 text-muted text-sm">
              <summary className="inline-flex min-h-11 cursor-pointer items-center underline">
                {t("footnotes")}
              </summary>
              <p className="whitespace-pre-line">{translation.footnotes}</p>
            </details>
          )}
        </div>
      )}
      <details data-tafsir={ayah.id} className="mt-2">
        <summary
          aria-label={t("tafsirOf", { number })}
          className="inline-flex min-h-11 cursor-pointer items-center text-accent underline"
        >
          {t("tafsir")}
        </summary>
        <div />
      </details>
    </li>
  );
}
