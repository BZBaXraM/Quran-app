import { readFileSync } from "node:fs";
import { type Mode, splitAyah, transliterateAyah } from "../src";

export type Ayah = { surah: number; ayah: number; text: string; words: string[] };

// Арабский текст в тестах берётся только из файла Tanzil.
const file = new URL("../../../data/raw/quran-uthmani.xml", import.meta.url);

export const quran = new Map<string, Ayah>();
let surah = 0;
for (const line of readFileSync(file, "utf8").split("\n")) {
  const sura = line.match(/<sura index="(\d+)"/);
  if (sura) surah = Number(sura[1]);
  const aya = line.match(/<aya index="(\d+)" text="([^"]*)"/);
  if (!aya?.[2]) continue;
  const ayah = Number(aya[1]);
  const words = splitAyah(aya[2]).map((word) => word.text);
  quran.set(`${surah}:${ayah}`, { surah, ayah, text: aya[2], words });
}

export function getAyah(ref: string): Ayah {
  const ayah = quran.get(ref);
  if (!ayah) throw new Error(`Нет аята ${ref}`);
  return ayah;
}

/** Транскрипция аята «1:2» или одного слова «1:2:3». */
export function translit(ref: string, mode: Mode = "full"): string {
  const [surahPart, ayahPart, word] = ref.split(":");
  const { surah, ayah, words } = getAyah(`${surahPart}:${ayahPart}`);
  const result = transliterateAyah(words, { surah, ayah, mode });
  return word ? (result[Number(word) - 1] ?? "") : result.join(" ");
}
