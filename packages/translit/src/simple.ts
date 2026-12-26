const REPLACEMENTS: [RegExp, string][] = [
  [/[ʿʾ]/g, "'"],
  [/ḥ/g, "h"],
  [/ṣ|s\u0331/g, "s"],
  [/ḍ/g, "d"],
  [/ṭ/g, "t"],
  [/[ẓẕ]/g, "z"],
  [/ə\u0304/g, "ə"],
  [/ā/g, "a"],
  [/ē/g, "e"], // только в ручных правках
  [/ī/g, "i"],
  [/ū/g, "u"],
];

/** Режим «Sadə»: механическая замена знаков из «Dəqiq». */
export function toSimple(full: string): string {
  let result = full.normalize("NFC");
  for (const [pattern, replacement] of REPLACEMENTS) result = result.replace(pattern, replacement);
  return result;
}
