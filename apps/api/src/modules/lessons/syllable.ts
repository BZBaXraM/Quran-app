import { HARAKAT, LETTER_SLUGS, type Letter } from "@oxu/shared";
import { transliterateAyah } from "@oxu/translit";

/** Урок ссылается на слово, букву или слог, которых нет. */
export class RefError extends Error {
  constructor(readonly ref: string) {
    super(`Нет такого слова или буквы: ${ref}`);
  }
}

const ZWJ = /\u200D/g; // просит шрифт показать форму буквы в слове

export type TextInfo = {
  /** Ключ аудио и карточки: letter:ba или syllable:ba:fatha. */
  key: string;
  translit: string;
  /** Подписи, которые считаются верными. У буквы это и название, и знак. */
  accepted: string[];
};

/** Буква (в любой форме) или слог с краткой гласной. Другой текст в уроке недопустим. */
export function describeText(text: string, letters: Letter[]): TextInfo {
  const bare = text.replace(ZWJ, "");
  const letter = letters.find(({ char }) => bare.startsWith(char));
  const slug = letter && LETTER_SLUGS[letter.id - 1];
  if (!letter || !slug) throw new RefError(text);
  const mark = bare.slice(letter.char.length);
  if (mark === "") {
    const accepted = [letter.nameAz, letter.translitFull].filter(Boolean);
    return { key: `letter:${slug}`, translit: letter.nameAz, accepted };
  }
  const haraka = Object.entries(HARAKAT).find(([, sign]) => sign === mark)?.[0];
  if (!haraka) throw new RefError(text);
  // Второе слово нужно, чтобы слог не оказался в конце аята: там краткая гласная не читается.
  const words = [bare, bare];
  const translit = transliterateAyah(words, { surah: 1, ayah: 1, mode: "full" })[0] ?? "";
  return { key: `syllable:${slug}:${haraka}`, translit, accepted: [translit] };
}

/** Все ключи аудио и карточек: 29 названий букв и 87 слогов. */
export function audioKeys(letters: Letter[]): Set<string> {
  const marks = ["", ...Object.values(HARAKAT)];
  return new Set(
    letters.flatMap(({ char }) => marks.map((mark) => describeText(char + mark, letters).key)),
  );
}
