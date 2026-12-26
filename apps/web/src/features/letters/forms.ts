import type { Letter } from "@oxu/shared";

const ZWJ = "\u200D"; // просит шрифт показать соединённую форму

/** Формы буквы в слове. Хамза не соединяется ни с чем и стоит только отдельно. */
export function letterForms({ char, joinsLeft }: Pick<Letter, "char" | "joinsLeft">) {
  if (char === "ء") return { isolated: char, initial: null, medial: null, final: null };
  const final = ZWJ + char;
  return {
    isolated: char,
    initial: joinsLeft ? char + ZWJ : char,
    medial: joinsLeft ? ZWJ + char + ZWJ : final,
    final,
  };
}
