import { expect, test } from "bun:test";
import letters from "../../../../../data/letters.json";
import { letterForms } from "./forms";

test("шесть букв и хамза не соединяются со следующей", () => {
  const chars = letters.filter((letter) => !letter.joinsLeft).map((letter) => letter.char);
  expect(chars.sort()).toEqual([..."ادذرزوء"].sort());
});

test("у несоединяющейся буквы середина совпадает с концом", () => {
  const forms = letterForms({ char: "د", joinsLeft: false });
  expect(forms.medial).toBe(forms.final);
  expect(forms.initial).toBe(forms.isolated);
});

test("хамза бывает только отдельно", () => {
  expect(letterForms({ char: "ء", joinsLeft: false }).final).toBeNull();
});
