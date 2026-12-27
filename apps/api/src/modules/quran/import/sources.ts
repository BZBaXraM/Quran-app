import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";

const RAW_DIR = new URL("../../../../../../data/raw/", import.meta.url);

/** Откуда взять каждый файл, если его нет в data/raw. */
const SOURCES = {
  "quran-uthmani.xml":
    "https://tanzil.net/download: тип Uthmani, формат XML, отметить pause marks, sajdah signs, rub-el-hizb signs, superscript alefs и tatweel; остальное снять",
  "quran-data.xml": "https://tanzil.net/res/text/metadata/quran-data.xml",
  "azeri_musayev.xml": "https://quranenc.com/en/browse/azeri_musayev, кнопка XML",
  "azeri_mokhtasar.sqlite": "https://quranenc.com/downloads/sqlite/azeri_mokhtasar.sqlite",
  "sura-names-az.json": "https://quranenc.com/api/v1/translations/sowar_names?iso_code=az",
  "quran-align/Husary_Muallim_128kbps.json":
    "https://github.com/cpfair/quran-align/releases, архив release-2016-11-24",
} as const;

export type SourceName = keyof typeof SOURCES;

/** Читает исходник и сверяет его SHA-256 с data/raw/checksums.json. */
export async function readSourceBytes(name: SourceName, dir: URL = RAW_DIR): Promise<Buffer> {
  const file = new URL(name, dir);
  if (!existsSync(file)) {
    throw new Error(`Нет файла data/raw/${name}\nСкачайте его: ${SOURCES[name]}`);
  }
  const checksums = JSON.parse(await readFile(new URL("checksums.json", RAW_DIR), "utf8"));
  const content = await readFile(file);
  if (createHash("sha256").update(content).digest("hex") !== checksums[name]) {
    throw new Error(`data/raw/${name}: SHA-256 не совпадает с checksums.json`);
  }
  return content;
}

export async function readSource(name: SourceName, dir?: URL): Promise<string> {
  return (await readSourceBytes(name, dir)).toString("utf8");
}
