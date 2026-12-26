export const MARK = {
  fathatan: "\u064B",
  dammatan: "\u064C",
  kasratan: "\u064D",
  fatha: "\u064E",
  damma: "\u064F",
  kasra: "\u0650",
  shadda: "\u0651",
  sukun: "\u0652",
  hamzaAbove: "\u0654",
  daggerAlif: "\u0670",
  silent: "\u06DF",
  /** Алиф, который читается только при остановке. */
  silentUnlessPause: "\u06E0",
  smallWaw: "\u06E5",
  smallYeh: "\u06E6",
  smallHighYeh: "\u06E7",
  smallHighNoon: "\u06E8",
} as const;

export const ALIF = "\u0627";
export const ALIF_WASLA = "\u0671";
export const TATWEEL = "\u0640";
export const TA_MARBUTA = "\u0629";
export const LAM = "\u0644";
export const HA = "\u0647";
export const WAW = "\u0648";
export const ALIF_MAKSURA = "\u0649";
export const YA = "\u064A";

export const HAMZA_SOUND = "ʾ";

/** Согласные из таблицы 5.1. Алиф, васла и татвиль своего звука не имеют. */
export const CONSONANTS: Readonly<Record<string, string>> = {
  ء: HAMZA_SOUND,
  أ: HAMZA_SOUND,
  إ: HAMZA_SOUND,
  ؤ: HAMZA_SOUND,
  ئ: HAMZA_SOUND,
  ب: "b",
  ت: "t",
  ة: "t",
  ث: "s\u0331",
  ج: "c",
  ح: "ḥ",
  خ: "x",
  د: "d",
  ذ: "ẕ",
  ر: "r",
  ز: "z",
  س: "s",
  ش: "ş",
  ص: "ṣ",
  ض: "ḍ",
  ط: "ṭ",
  ظ: "ẓ",
  ع: "ʿ",
  غ: "ğ",
  ف: "f",
  ق: "q",
  ك: "k",
  ل: "l",
  م: "m",
  ن: "n",
  ه: "h",
  و: "v",
  ي: "y",
  ى: "y",
};

/** После этих букв фатха читается как «a», а не «ə» (таблица 5.2). */
export const HEAVY = new Set("صضطظغخقر");

export const SUN = new Set("تثدذرزسشصضطظلن");

const MUQATTAAT: Readonly<Record<string, string>> = {
  الم: "əlif-lə̄m-mīm",
  المص: "əlif-lə̄m-mīm-ṣād",
  الر: "əlif-lə̄m-rā",
  المر: "əlif-lə̄m-mīm-rā",
  كهيعص: "kə̄f-hə̄-yə̄-ʿəyn-ṣād",
  طه: "ṭā-hə̄",
  طسم: "ṭā-sīn-mīm",
  طس: "ṭā-sīn",
  يس: "yə̄-sīn",
  ص: "ṣād",
  حم: "ḥə̄-mīm",
  عسق: "ʿəyn-sīn-qāf",
  ق: "qāf",
  ن: "nūn",
};

const MUQATTAAT_SURAHS = new Set([
  2, 3, 7, 10, 11, 12, 13, 14, 15, 19, 20, 26, 27, 28, 29, 30, 31, 32, 36, 38, 40, 41, 42, 43, 44,
  45, 46, 50, 68,
]);

/** Правило 1. Словарь применяется только по номеру аята: такие же буквы бывают в обычных словах. */
export function lookupMuqattaat(word: string, surah: number, ayah: number): string | null {
  const applies = (ayah === 1 && MUQATTAAT_SURAHS.has(surah)) || (surah === 42 && ayah === 2);
  if (!applies) return null;
  const letters = word.replace(/[^\u0621-\u064A]/g, "");
  const result = MUQATTAAT[letters];
  if (result === undefined) throw new Error(`${surah}:${ayah}: мукаттаат нет в словаре`);
  return result;
}
