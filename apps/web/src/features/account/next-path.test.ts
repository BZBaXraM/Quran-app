import { expect, test } from "bun:test";
import { safeNextPath } from "./next-path";

test("свои адреса сохраняются", () => {
  expect(safeNextPath("/quran/2#ayah-255")).toBe("/quran/2#ayah-255");
});

test.each([
  undefined,
  "",
  [["/a", "/b"]],
  "https://evil.example",
  "//evil.example",
  "/\\evil.example",
  "/\t/evil.example",
  "javascript:alert(1)",
])("чужой или неверный адрес %p заменяется", (next) => {
  expect(safeNextPath(next)).toBe("/panel");
});
