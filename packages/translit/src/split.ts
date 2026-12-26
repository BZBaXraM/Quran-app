/** Знаки остановки и разметки, которые у Tanzil бывают отдельными токенами. */
const MARK_TOKEN = /^[\u06D6-\u06DC\u06DE\u06E9]+$/;

export type SplitWord = {
  text: string;
  leadingMark: string | null;
  trailingMark: string | null;
};

const join = (a: string | null, b: string) => (a === null ? b : `${a} ${b}`);

/**
 * Делит аят Tanzil на слова. Текст не меняется: склейка
 * leadingMark, text и trailingMark через пробел даёт исходную строку.
 */
export function splitAyah(text: string): SplitWord[] {
  const words: SplitWord[] = [];
  let leadingMark: string | null = null;
  for (const token of text.split(" ")) {
    const last = words.at(-1);
    if (!MARK_TOKEN.test(token)) {
      words.push({ text: token, leadingMark, trailingMark: null });
      leadingMark = null;
    } else if (last) {
      last.trailingMark = join(last.trailingMark, token);
    } else {
      leadingMark = join(leadingMark, token);
    }
  }
  return words;
}
