import { describe, expect, test } from "bun:test";
import type { SurahListItem } from "@oxu/shared";
import { filterSurahs, normalizeName } from "./search";
import { wordAt } from "./timing";

describe("wordAt", () => {
  const timing: [number, number, number][] = [
    [1, 100, 500],
    [2, 510, 900],
    [3, 2000, 2500],
  ];
  test.each([
    [0, null],
    [100, 1],
    [505, 1],
    [510, 2],
    [1200, 2],
    [1500, null],
    [2000, 3],
    [9999, null],
  ])("%i мс", (ms, word) => {
    expect(wordAt(timing, ms)).toBe(word);
  });
  test("пустые тайминги", () => expect(wordAt([], 10)).toBeNull());
});

describe("поиск сур", () => {
  const surah = (id: number, nameAz: string, firstJuz: number, lastJuz: number): SurahListItem => ({
    id,
    nameAz,
    nameAr: "",
    ayahCount: 1,
    revelation: "meccan",
    firstJuz,
    lastJuz,
  });
  const surahs = [
    surah(1, "əl-Fatihə", 1, 1),
    surah(2, "əl-Bəqərə", 1, 3),
    surah(12, "Yusuf", 12, 13),
    surah(112, "əl-İxlas", 30, 30),
  ];
  const ids = (query: string, juz: number | null = null) =>
    filterSurahs(surahs, query, juz).map((s) => s.id);

  test("имя без азербайджанской раскладки", () => {
    expect(normalizeName("əl-İxlas")).toBe("elixlas");
    expect(ids("fatihe")).toEqual([1]);
    expect(ids("EL-BEQERE")).toEqual([2]);
    expect(ids("ixlas")).toEqual([112]);
  });
  test("номер ищется с начала", () => expect(ids("1")).toEqual([1, 12, 112]));
  test("джуз внутри суры", () => {
    expect(ids("", 2)).toEqual([2]);
    expect(ids("fatihe", 30)).toEqual([]);
  });
  test("одни знаки не находят всё подряд", () => expect(ids("---")).toEqual([]));
});
