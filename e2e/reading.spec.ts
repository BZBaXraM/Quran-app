import { expect, type Page, test } from "@playwright/test";

const SAMPLE_RATE = 8000;

/** Тишина в WAV вместо записи чтеца, с поддержкой Range: без неё не работает перемотка. */
async function mockAudio(page: Page, seconds = 6) {
  const size = SAMPLE_RATE * seconds;
  const wav = Buffer.alloc(44 + size, 128);
  wav.write("RIFF", 0);
  wav.writeUInt32LE(36 + size, 4);
  wav.write("WAVEfmt ", 8);
  wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20);
  wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(SAMPLE_RATE, 24);
  wav.writeUInt32LE(SAMPLE_RATE, 28);
  wav.writeUInt16LE(1, 32);
  wav.writeUInt16LE(8, 34);
  wav.write("data", 36);
  wav.writeUInt32LE(size, 40);
  await page.route("**/e2e-audio/**", (route) => {
    const start = Number(
      route
        .request()
        .headers()
        .range?.match(/bytes=(\d+)/)?.[1] ?? 0,
    );
    return route.fulfill({
      status: 206,
      contentType: "audio/wav",
      headers: {
        "Accept-Ranges": "bytes",
        "Content-Range": `bytes ${start}-${wav.length - 1}/${wav.length}`,
      },
      body: wav.subarray(start),
    });
  });
}

const word = (page: Page, key: string) => page.locator(`[data-word="${key}"]`);
const activeWord = (page: Page) => page.locator("[data-active]");
const openSettings = (page: Page) => page.getByText("Görünüş", { exact: true }).click();

test("список сур: поиск, фильтр по джузу, переход", async ({ page }) => {
  await page.goto("/quran");
  const items = page.getByRole("main").getByRole("listitem");
  await expect(items).toHaveCount(114);
  await page.getByLabel("Cüz").selectOption("2");
  await expect(items).toHaveCount(1);
  await page.getByLabel("Cüz").selectOption("");
  await page.getByLabel("Nömrə və ya ad").fill("yoxdur bele sure");
  await expect(page.getByText("Heç nə tapılmadı")).toBeVisible();
  await page.getByLabel("Nömrə və ya ad").fill("fatihe");
  await expect(items).toHaveCount(1);
  await items.getByRole("link").click();
  await expect(page).toHaveURL("/quran/1");
  await expect(page.locator(".ayah")).toHaveCount(7);
});

test("сура 1: три слоя, ничего не выходит за экран", async ({ page }) => {
  await page.goto("/quran/1");
  const first = page.locator("#ayah-1");
  await expect(first.locator(".arabic").first()).toBeVisible();
  await expect(first.locator(".translit-full").first()).toHaveText("bismi");
  await expect(first.locator(".translit-simple").first()).toBeHidden();
  await expect(first.locator(".translation")).toBeVisible();
  await expect(first.getByText("Yoxlanılır")).toBeVisible();
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBe(0);
});

test("нажатие на слово проигрывает его отрезок", async ({ page }) => {
  await mockAudio(page);
  await page.goto("/quran/1");
  await word(page, "1:3").click();
  await expect(activeWord(page)).toHaveAttribute("data-word", "1:3");
  await expect(activeWord(page)).toHaveCount(0); // отрезок кончился, следующее слово не началось
  const audio = page.locator("audio");
  expect(await audio.evaluate((el: HTMLAudioElement) => el.paused)).toBe(true);
  const stoppedAt = await audio.evaluate((el: HTMLAudioElement) => el.currentTime);
  expect(stoppedAt).toBeGreaterThan(2.7);
  expect(stoppedAt).toBeLessThan(3.1);
});

test("подсветка идёт за записью и переходит к следующему аяту", async ({ page }) => {
  await mockAudio(page);
  await page.goto("/quran/1");
  await page.getByRole("button", { name: "Dinlə", exact: true }).click();
  for (const key of ["1:1", "1:2", "1:3", "1:4", "2:1"]) {
    await expect(activeWord(page)).toHaveAttribute("data-word", key, { timeout: 8000 });
  }
  await page.getByRole("button", { name: "Dayandır" }).click();
  await expect(page.getByRole("button", { name: "Dinlə", exact: true })).toBeVisible();
});

test("повтор аята и скорость", async ({ page }) => {
  await mockAudio(page, 1);
  await page.goto("/quran/1");
  await page.getByLabel("Ayənin təkrarı").selectOption("3");
  await page.getByLabel("Sürət").selectOption("0.75");
  await page.evaluate(() => {
    const counter = window as unknown as { ended: string[] };
    counter.ended = [];
    const audio = document.querySelector("audio");
    // capture: раньше обработчика плеера, который сразу переключает аят
    const onEnded = () => counter.ended.push(`${audio?.src.slice(-10)}@${audio?.playbackRate}`);
    audio?.addEventListener("ended", onEnded, { capture: true });
  });
  await page.getByRole("button", { name: "2. ayəni dinlə" }).click();
  const ended = () => page.evaluate(() => (window as unknown as { ended: string[] }).ended);
  await expect.poll(async () => (await ended()).length, { timeout: 12_000 }).toBeGreaterThan(3);
  expect((await ended()).slice(0, 4)).toEqual([
    "001002.mp3@0.75",
    "001002.mp3@0.75",
    "001002.mp3@0.75",
    "001003.mp3@0.75",
  ]);
});

test("если аудио не загрузилось, текст доступен", async ({ page }) => {
  await page.route("**/e2e-audio/**", (route) => route.abort());
  await page.goto("/quran/1");
  await page.getByRole("button", { name: "Dinlə", exact: true }).click();
  await expect(page.getByText("Audio yüklənmədi")).toBeVisible();
  await expect(word(page, "1:1")).toBeVisible();
  await mockAudio(page);
  await page.getByRole("button", { name: "Dinlə", exact: true }).click();
  await expect(activeWord(page)).toHaveAttribute("data-word", "1:1");
});

test("режимы транскрипции сохраняются", async ({ page }) => {
  await mockAudio(page);
  await page.goto("/quran/1");
  await openSettings(page);
  await page.getByText("Sadə", { exact: true }).click();
  await expect(word(page, "1:3").locator(".translit-simple")).toHaveText("r-rahməni");
  await expect(word(page, "1:3").locator(".translit-simple")).toBeVisible();
  await page.getByText("Toxunanda", { exact: true }).click();
  await page.reload();
  await expect(word(page, "1:3").locator(".translit-simple")).toBeHidden();
  await word(page, "1:3").click();
  await expect(word(page, "1:3").locator(".translit-simple")).toBeVisible();
  await expect(word(page, "1:2").locator(".translit-simple")).toBeHidden();
  await openSettings(page);
  await page.getByText("Tərcüməni göstər").click();
  await expect(page.locator("#ayah-1 .translation")).toBeHidden();
});

test("тафсир загружается при открытии и показан с источником", async ({ page }) => {
  let requests = 0;
  page.on("request", (request) => {
    if (request.url().includes("/tafsir")) requests++;
  });
  await page.goto("/quran/1");
  const button = page.locator("#ayah-2 summary", { hasText: "Təfsir" });
  const source = page.locator("#ayah-2").getByRole("link", { name: "QuranEnc.com v1.0.0" });
  await expect(button).toBeVisible();
  expect(requests).toBe(0);
  await page.route("**/tafsir", (route) => route.abort());
  await button.click();
  // Запрос повторяется дважды, прежде чем показать ошибку.
  const retry = page.locator("#ayah-2").getByRole("button", { name: "Yenidən cəhd et" });
  await expect(retry).toBeVisible({ timeout: 10_000 });
  await page.unroute("**/tafsir");
  await retry.click();
  await expect(source).toBeVisible();
  const loaded = requests;
  await button.click();
  await expect(source).toBeHidden();
  await button.click();
  await expect(source).toBeVisible();
  expect(requests).toBe(loaded);
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBe(0);
});

test("басмала: у суры 1 это аят 1, у суры 9 её нет, у остальных отдельной строкой", async ({
  page,
}) => {
  const lines = async (surah: number) => {
    await page.goto(`/quran/${surah}`);
    return page.locator("header .arabic").allTextContents();
  };
  expect(await lines(1)).toHaveLength(1); // только название суры
  const basmala = (await page.locator("#ayah-1 .arabic").allTextContents()).join(" ");
  expect((await lines(2))[1]).toBe(basmala);
  expect(await lines(9)).toHaveLength(1);
});

test("ссылка на аят открывает его, стрелки ходят по словам", async ({ page }) => {
  await page.goto("/quran/2#ayah-255");
  await expect(page.locator("#ayah-255")).toBeInViewport();
  await expect(word(page, "255:1")).toBeInViewport();
  await word(page, "255:1").focus();
  await page.keyboard.press("ArrowLeft");
  await expect(word(page, "255:2")).toBeFocused();
});

test("алфавит, источники и несуществующая сура", async ({ page }) => {
  await page.goto("/elifba");
  await expect(page.getByRole("main").getByRole("listitem")).toHaveCount(29);
  await page.goto("/haqqinda");
  await expect(page.getByRole("link", { name: "Tanzil" })).toHaveAttribute(
    "href",
    "https://tanzil.net",
  );
  expect((await page.goto("/quran/115"))?.status()).toBe(404);
  await expect(page.getByText("Səhifə tapılmadı")).toBeVisible();
});
