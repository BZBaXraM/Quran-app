import { expect, test } from "bun:test";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import checksums from "../../../data/raw/checksums.json";
import { splitAyah, transliterateAyah } from "../src";
import { quran } from "./quran";

test("исходник Tanzil не изменён", () => {
  const file = new URL("../../../data/raw/quran-uthmani.xml", import.meta.url);
  const hash = createHash("sha256").update(readFileSync(file)).digest("hex");
  expect(hash).toBe(checksums["quran-uthmani.xml"]);
  expect(quran.size).toBe(6236);
});

test("склейка слов и знаков равна исходному аяту", () => {
  for (const { text } of quran.values()) {
    const parts = splitAyah(text).flatMap((w) => [w.leadingMark, w.text, w.trailingMark]);
    expect(parts.filter((part) => part !== null).join(" ")).toBe(text);
  }
});

test.each(["full", "simple"] as const)("прогон всех аятов, режим %s", (mode) => {
  const twoVowels = /[əaiuāīū]\u0304?[əaiuāīū]/;
  for (const [ref, { surah, ayah, words }] of quran) {
    const result = transliterateAyah(words, { surah, ayah, mode });
    expect(result).toHaveLength(words.length);
    for (const word of result) {
      const isValid = word !== "" && !/\p{Script=Arabic}/u.test(word) && !twoVowels.test(word);
      if (!isValid) throw new Error(`${ref}: «${word}»`);
      if (word !== word.normalize("NFC")) throw new Error(`${ref}: не NFC`);
    }
  }
});
