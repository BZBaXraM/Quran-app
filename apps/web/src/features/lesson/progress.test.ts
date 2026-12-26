import { expect, test } from "bun:test";
import { answer, type Item, localScore, next, startProgress } from "./progress";

const arabic = { text: "ب", translit: "bə", audio: null };
const see = (key: string): Item => ({
  key,
  exercise: { type: "see_choose_translit", prompt: arabic, options: ["bə", "tə"], answer: 0 },
});
const read: Item = { key: "r", exercise: { type: "read_aloud", prompt: arabic } };

test("ошибочное упражнение возвращается в конец один раз, балл считается по первой попытке", () => {
  const items = [see("0"), see("1")];
  const [a, b] = items as [Item, Item];
  let state = startProgress(items);
  state = next(answer(state, a.exercise, 1));
  state = next(answer(state, b.exercise, 0));
  expect(state.queue).toEqual(["0", "1", "0"]);
  state = next(answer(state, a.exercise, 1)); // снова неверно, но больше не возвращается
  expect(state.queue).toHaveLength(3);
  expect(state.at).toBe(3);
  expect(state.first).toEqual({ "0": 1, "1": 0 });
  expect(localScore(items, state.first)).toBe(50);
});

test("второе нажатие, пока открыт разбор, ничего не меняет", () => {
  const items = [see("0")];
  const [a] = items as [Item];
  const state = answer(startProgress(items), a.exercise, 1);
  expect(answer(state, a.exercise, 0)).toBe(state);
});

test("«Səhv etdim» возвращает чтение вслух, но не меняет балл", () => {
  const items = [see("0"), read];
  let state = next(answer(startProgress(items), (items[0] as Item).exercise, 0));
  state = answer(state, read.exercise, false);
  expect(state.queue).toEqual(["0", "r", "r"]);
  expect(localScore(items, state.first)).toBe(100);
});
