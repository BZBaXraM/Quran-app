import { assert } from "./parse";

/**
 * Опечатки версии 1.0.0. Исправить их у себя разрешила команда IslamHouse (письмо от 28.12.2026).
 * Других правок не добавлять без такого же разрешения: условие QuranEnc не менять текст.
 */
const FIXES = [
  { surah: 2, number: 63, from: "çəkindirnək", to: "çəkindirmək" },
  { surah: 2, number: 63, from: "Uca\nAllahın", to: "Uca Allahın" },
  { surah: 4, number: 163, from: "\u064FEy Peyğəmbər!", to: "Ey Peyğəmbər!" },
  { surah: 6, number: 47, from: "\u064FEy Peyğəmbər!", to: "Ey Peyğəmbər!" },
];

/** Если опечатки в файле уже нет, импорт останавливается: значит, правку пора убрать. */
export function fixTafsir<T extends { surah: number; number: number; text: string }>(
  ayahs: T[],
): T[] {
  const fixed = [...ayahs];
  for (const { surah, number, from, to } of FIXES) {
    const index = fixed.findIndex((a) => a.surah === surah && a.number === number);
    const ayah = fixed[index];
    assert(
      ayah?.text.split(from).length === 2,
      `Тафсир ${surah}:${number}: опечатки больше нет, уберите правку из tafsir-fixes.ts`,
    );
    fixed[index] = { ...ayah, text: ayah.text.replace(from, to) };
  }
  return fixed;
}
