import { expect, test } from "bun:test";
import type { Rule } from "@oxu/shared";
import { splitAyah } from "@oxu/translit";
import { rulesOf } from "../src/modules/lessons/tajweed";
import { parseTanzil } from "../src/modules/quran/import/parse";

// Арабский текст в тестах берётся только из файла Tanzil.
const file = new URL("../../../data/raw/quran-uthmani.xml", import.meta.url);
const ayahs = parseTanzil(await Bun.file(file).text()).map((ayah) => ({
  ref: `${ayah.surah}:${ayah.number}`,
  words: splitAyah(ayah.text),
}));
const wordsOf = (ref: string) => {
  const [, ayah, from = "", to = from] = ref.match(/^(\d+:\d+):(\d+)(?:-(\d+))?$/) ?? [];
  const found = ayahs.find((item) => item.ref === ayah);
  if (!found) throw new Error(`Нет аята ${ref}`);
  return found.words.slice(Number(from) - 1, Number(to));
};
const pairs = ayahs.flatMap(({ ref, words }) =>
  words.slice(1).map((next, i) => ({
    ref: `${ref}:${i + 1}`,
    text: words[i]?.text ?? "",
    next: next.text,
    // Второе слово берём только первой буквой: правила внутри него здесь не нужны.
    rules: rulesOf([
      words[i] ?? next,
      { text: next.text.match(/^.\p{M}*/u)?.[0] ?? "", trailingMark: null },
    ]),
  })),
);
const only = (rules: Set<Rule>, prefix: string) => [...rules].filter((r) => r.startsWith(prefix));

/**
 * Правило мы считаем по следующей букве, а Tanzil отдельно записал его знаками: сукун при изхаре,
 * малый мим при иклабе, пустая буква при идгаме и ихфе. По всему Корану они должны совпасть.
 */
test("нун в конце слова: правило по букве совпадает со знаком в тексте", () => {
  const groups = { "\u0652": "nun_izhar", "\u06E2": "nun_iqlab" } as const;
  let checked = 0;
  const wrong = pairs.filter(({ text, rules, next }) => {
    const [, mark] = text.match(/ن([\u0652\u06E2]?)$/) ?? [];
    if (mark === undefined || next.startsWith("\u0671")) return false;
    checked++;
    const expected = groups[mark as keyof typeof groups];
    if (expected) return !rules.has(expected);
    const isJoined = /^.\u0651/u.test(next) || /^[يو]/.test(next);
    return !rules.has(isJoined ? "nun_idgham" : "nun_ikhfa");
  });
  expect(checked).toBeGreaterThan(3500);
  // 75:27: здесь положена пауза, и нун читается ясно вопреки букве.
  expect(wrong.map((pair) => pair.ref)).toEqual(["75:27:2"]);
});

test("танвин: малый мим стоит ровно там, где иклаб", () => {
  const wrong = pairs.filter(({ text, rules }) => {
    // Иклаб внутри слова (2:261, 12:43) к танвину на конце не относится.
    if (!/[\u064B-\u064D][\u06E2\u06ED]?[اى]?$/.test(text) || /ن\u06E2ب/.test(text)) return false;
    const last = text.match(/[\u064B-\u064D].*$/)?.[0] ?? "";
    return /[\u06E2\u06ED]/.test(last) !== rules.has("nun_iqlab");
  });
  expect(wrong.map((pair) => pair.ref)).toEqual([]);
});

test("мим в конце слова: правило по букве совпадает со знаком в тексте", () => {
  let checked = 0;
  const wrong = pairs.filter(({ text, rules, next }) => {
    const [, mark] = text.match(/م(\u0652?)$/) ?? [];
    if (mark === undefined || next.startsWith("\u0671")) return false;
    checked++;
    const expected = mark ? "mim_izhar" : next.startsWith("م") ? "mim_idgham" : "mim_ikhfa";
    return !only(rules, "mim").includes(expected);
  });
  expect(checked).toBeGreaterThan(3000);
  expect(wrong.map((pair) => pair.ref)).toEqual([]);
});

test("знак «мадда» на конце слова перед хамзой это всегда мунфасиль", () => {
  const found = pairs.filter(
    ({ text, next }) => /\u0653(?:ا\u06DF)?$/.test(text) && /^[ءأإ]/.test(next),
  );
  expect(found.length).toBeGreaterThan(1000);
  const wrong = found.filter(({ text, rules }) => {
    const isSmall = /[\u06E5\u06E6]\u0653(?:ا\u06DF)?$/.test(text);
    return rules.has("madd_munfasil") === isSmall;
  });
  expect(wrong.map((pair) => pair.ref)).toEqual([]);
});

test.each<[string, Rule[]]>([
  ["2:19:5", []],
  ["1:7:9", ["madd_lazim"]],
  ["110:1:2", ["madd_muttasil"]],
  ["108:1:1", ["ghunna"]],
  ["112:3:1-2", ["mim_izhar", "qalqala"]],
])("слова %s", (ref, expected) => {
  const rules = rulesOf(wordsOf(ref));
  for (const rule of expected) expect([...rules]).toContain(rule);
});
