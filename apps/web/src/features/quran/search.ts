import type { SurahListItem } from "@oxu/shared";

const LETTERS: Record<string, string> = { ə: "e", ı: "i", ş: "s", ç: "c", ğ: "g", ö: "o", ü: "u" };

/** «əl-Fatihə» и «el fatihe» дают одну строку: ученик может писать без азербайджанской раскладки. */
export function normalizeName(name: string): string {
  return name
    .toLocaleLowerCase("az")
    .replace(/[əışçğöü]/g, (letter) => LETTERS[letter] ?? letter)
    .normalize("NFD")
    .replace(/[^a-z0-9]/g, "");
}

export function filterSurahs(surahs: SurahListItem[], query: string, juz: number | null) {
  const text = query.trim();
  const name = normalizeName(text);
  return surahs.filter((surah) => {
    if (juz !== null && (juz < surah.firstJuz || juz > surah.lastJuz)) return false;
    if (text === "") return true;
    if (/^\d+$/.test(text)) return String(surah.id).startsWith(String(Number(text)));
    return (
      (name !== "" && normalizeName(surah.nameAz).includes(name)) || surah.nameAr.includes(text)
    );
  });
}
