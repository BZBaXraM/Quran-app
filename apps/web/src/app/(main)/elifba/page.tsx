import type { Metadata } from "next";
import { connection } from "next/server";
import { getTranslations } from "next-intl/server";
import { Arabic } from "@/components/arabic";
import { Icon } from "@/components/icons";
import { letterForms } from "@/features/letters/forms";
import { fetchLetters } from "@/lib/api";

const FORMS = ["isolated", "initial", "medial", "final"] as const;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("alphabet");
  return { title: t("title") };
}

export default async function AlphabetPage() {
  await connection(); // при сборке API не запущен; ответ API кешируется
  const t = await getTranslations("alphabet");
  const letters = await fetchLetters();
  return (
    <>
      <h1 className="mb-2 font-semibold text-2xl">{t("title")}</h1>
      <p className="mb-6 text-muted">{t("intro")}</p>
      {letters.length === 0 && <p className="py-8 text-center text-muted">{t("empty")}</p>}
      <ul className="grid gap-4 sm:grid-cols-2">
        {letters.map((letter) => {
          const forms = letterForms(letter);
          return (
            <li key={letter.id} className="rounded-xl border border-line bg-surface p-4">
              <div className="flex items-baseline gap-3">
                <h2 className="font-semibold text-xl">{letter.nameAz}</h2>
                {letter.translitFull && (
                  <p className="text-muted">
                    {letter.translitFull}
                    {letter.translitSimple !== letter.translitFull && ` (${letter.translitSimple})`}
                  </p>
                )}
              </div>
              <dl dir="rtl" className="my-2 grid grid-cols-4 text-center">
                {FORMS.map((form) => (
                  <div key={form} className="flex flex-col-reverse">
                    <dt className="text-muted text-xs">{t(form)}</dt>
                    <dd>{forms[form] ? <Arabic>{forms[form]}</Arabic> : <NoForm />}</dd>
                  </div>
                ))}
              </dl>
              <p>{letter.hintAz}</p>
              <p className="mt-1 text-muted text-sm">
                {letter.isSun ? t("sun") : t("moon")} · {letter.isHeavy ? t("heavy") : t("light")}
                {!letter.joinsLeft && ` · ${t("doesNotJoin")}`}
              </p>
              <button type="button" className="button mt-3" disabled>
                <Icon name="sound" />
                {t("audioPending")}
              </button>
            </li>
          );
        })}
      </ul>
    </>
  );
}

function NoForm() {
  return <span className="inline-flex h-[4.4rem] items-center text-muted">–</span>;
}
