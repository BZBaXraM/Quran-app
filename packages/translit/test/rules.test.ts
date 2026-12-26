import { describe, expect, test } from "bun:test";
import { toSimple, transliterateAyah } from "../src";
import { getAyah, quran, translit } from "./quran";

// Ожидаемые строки взяты из примеров раздела 5.3 ТЗ или выведены из самого правила.
// Слова задаются ссылкой «сура:аят:слово»: арабский текст в тестах руками не пишется.
const nfc = (text: string) => text.normalize("NFC");
const wordsOf = (ref: string) => translit(ref).split(" ");

describe("правило 1: мукаттаат", () => {
  test.each([
    ["2:1", "əlif-lə̄m-mīm"],
    ["7:1", "əlif-lə̄m-mīm-ṣād"],
    ["10:1:1", "əlif-lə̄m-rā"],
    ["13:1:1", "əlif-lə̄m-mīm-rā"],
    ["19:1", "kə̄f-hə̄-yə̄-ʿəyn-ṣād"],
    ["20:1", "ṭā-hə̄"],
    ["26:1", "ṭā-sīn-mīm"],
    ["27:1:1", "ṭā-sīn"],
    ["36:1", "yə̄-sīn"],
    ["38:1:1", "ṣād"],
    ["40:1", "ḥə̄-mīm"],
    ["42:2", "ʿəyn-sīn-qāf"],
    ["50:1:1", "qāf"],
    ["68:1:1", "nūn"],
  ])("%s", (ref, expected) => {
    expect(translit(ref)).toBe(nfc(expected));
  });

  test("словарь не применяется вне своих сур", () => {
    const { words } = getAyah("2:1");
    const result = transliterateAyah(words, { surah: 4, ayah: 1, mode: "full" });
    expect(result[0]).not.toContain("-");
  });
});

describe("правило 2: пропуск знаков", () => {
  test("знаки остановки, мадда, татвиль и малый мим не влияют на вывод", () => {
    for (const { surah, ayah, words } of quran.values()) {
      const cleaned = words.map((word) =>
        word
          .replace(/[\u0653\u06D6-\u06DC\u06E2\u06E3\u06ED]/g, "")
          .replace(/\u0640(?=\u0670)/g, ""),
      );
      const ctx = { surah, ayah, mode: "full" } as const;
      expect(transliterateAyah(cleaned, ctx)).toEqual(transliterateAyah(words, ctx));
    }
  });

  test("буква со знаком немой пропускается", () => {
    expect(translit("2:5:1")).toBe(nfc("ulə̄ʾikə"));
    expect(translit("2:258:21")).toBe("ənə"); // U+06E0 в середине аята
  });

  test("алиф с U+06E0 в конце аята читается (решение в docs/decisions.md)", () => {
    for (const ref of ["33:10", "33:66", "33:67", "76:15"]) {
      expect(translit(ref)).toMatch(/(ə\u0304|ā)$/);
    }
  });
});

test("правило 3: хамза не пишется только в начале слова", () => {
  expect(translit("1:5:1")).toBe(nfc("iyyə̄kə"));
  expect(translit("1:5:3")).toBe(nfc("vəʾiyyə̄kə"));
  for (const [ref, { words }] of quran) {
    wordsOf(ref).forEach((word, i) => {
      if (/^[\u0621\u0623-\u0626]/.test(words[i] ?? "")) expect(word).not.toStartWith("ʾ");
    });
  }
  expect(translit("10:15:11")).toStartWith("ʾ"); // хамза вторая, после соединительной
});

test("правило 4: ташдид удваивает, но не на первой букве слова", () => {
  expect(translit("2:5")).toContain("min rabbihim");
});

test("правило 5: буква без огласовки перед ташдидом не пишется", () => {
  expect(wordsOf("20:86")).toContain("ərattum");
  expect(wordsOf("59:21")).toContain(nfc("linnə̄si"));
});

describe("правило 6: артикль", () => {
  test("лунная и солнечная буквы, слитный предлог", () => {
    expect(translit("1:2:4")).toBe(nfc("l-ʿə̄ləmīn"));
    expect(translit("1:1:3")).toBe(nfc("r-raḥmə̄ni"));
    expect(wordsOf("39:69")).toContain("bil-ḥəqqi");
    expect(wordsOf("114:6")).toContain(nfc("vən-nə̄s"));
  });

  test("артикль с одной лам отличается от относительного местоимения", () => {
    expect(translit("92:1:1")).toStartWith("vəl-l");
    expect(translit("1:7:2")).toBe(nfc("lləẕīnə"));
  });

  test("лам корня перед солнечной буквой не артикль", () => {
    expect(translit("3:155:6")).toStartWith("lt");
  });
});

describe("правило 7: соединительная хамза", () => {
  test("в начале аята", () => {
    expect(translit("1:2:1")).toStartWith("əl-");
    expect(translit("114:5:1")).toBe(nfc("əlləẕī"));
    expect(translit("1:6:1")).toStartWith("ih");
    expect(translit("12:9:1")).toStartWith("u"); // дамма на третьей букве
    expect(translit("6:106:1")).toStartWith("itt"); // ташдид считается за две буквы
  });

  test("в середине аята не пишется", () => {
    expect(translit("1:6:2")).toStartWith("ṣ-");
  });
});

test("правило 8: слово «Аллах»", () => {
  expect(translit("112:1:3")).toBe("llāhu"); // после фатхи
  expect(translit("1:1:2")).toBe(nfc("llə̄hi")); // после кясры
  expect(translit("112:2:1")).toBe("allāhu");
  expect(translit("1:2:2")).toBe(nfc("lillə̄hi"));
  expect(translit("77:31")).toEndWith("l-ləhəb");
});

test("правило 9: перед соединительной хамзой", () => {
  expect(translit("1:6")).toStartWith("ihdinə ṣ-ṣirāṭa");
  expect(translit("2:180")).toContain("xayrani l-vəṣiyyətu");
});

describe("правило 10: конец аята", () => {
  test("краткая гласная и танвин", () => {
    expect(translit("1:1:4")).toBe("r-raḥīm");
    expect(translit("112:1:4")).toBe("əḥəd");
    expect(translit("110:2:7")).toBe(nfc("əfvə̄cə̄"));
  });

  test("та-марбута читается h, малые вав и йа после ه не читаются", () => {
    let checked = 0;
    for (const [ref, { words }] of quran) {
      const last = words.at(-1) ?? "";
      if (/\u0629[\u064B-\u0652]*$|\u0647[\u064F\u0650][\u06E5\u06E6]\u0653?$/.test(last)) {
        expect(translit(ref)).toEndWith("h");
        checked++;
      }
    }
    expect(checked).toBeGreaterThan(100);
  });

  test("«iy» в конце становится «ī» (решение в docs/decisions.md)", () => {
    expect(translit("75:26")).toEndWith("ī");
  });
});

test("simple содержит только азербайджанские буквы, апостроф и дефис", () => {
  for (const [ref] of quran) {
    const simple = translit(ref, "simple");
    expect(simple).toMatch(/^[abcdefğhiklmnqrsştuvxyzə' -]+$/);
    expect(simple).toBe(toSimple(translit(ref, "full")));
  }
});

test("незнакомый символ вызывает ошибку, а не пропуск", () => {
  expect(() => transliterateAyah(["x"], { surah: 1, ayah: 1, mode: "full" })).toThrow("U+78");
});
