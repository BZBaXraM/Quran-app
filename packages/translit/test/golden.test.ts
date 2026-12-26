import { describe, expect, test } from "bun:test";
import golden from "./golden.json";
import { translit } from "./quran";

describe("эталоны раздела 5.5", () => {
  test.each(golden.ayahs)("$ref", ({ ref, full, simple }) => {
    expect(translit(ref, "full")).toBe(full.normalize("NFC"));
    expect(translit(ref, "simple")).toBe(simple.normalize("NFC"));
  });

  test.each(golden.words)("$ref содержит $full", ({ ref, full }) => {
    expect(translit(ref).split(" ")).toContain(full.normalize("NFC"));
  });
});
