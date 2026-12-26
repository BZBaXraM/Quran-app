import type { Rule } from "@oxu/shared";

/** Буква и её знаки. isWordStart: с неё начинается слово. */
type Cluster = { base: string; marks: string; isWordStart: boolean };
export type QuranWord = { text: string; trailingMark: string | null };

const SUKUN = "\u0652";
const SHADDA = "\u0651";
const MADDAH = "\u0653";
const VOWEL = /[\u064B-\u0650]/;
const TANWIN = /[\u064B-\u064D]/;
const SILENT = /[\u06DF\u06E0]/;
const WASLA = "\u0671";

/** Значение знаков остановки по их именам в Unicode и описанию Tanzil. */
const STOPS: Record<string, Rule> = {
  "\u06D6": "go_better",
  "\u06D7": "stop_better",
  "\u06D8": "stop_must",
  "\u06D9": "stop_never",
  "\u06DA": "stop_may",
  "\u06DB": "stop_one",
};

function clustersOf(words: QuranWord[]): Cluster[] {
  return words.flatMap(({ text }) => {
    const clusters: Cluster[] = [];
    for (const char of text) {
      const last = clusters.at(-1);
      if (/\p{M}/u.test(char) && last) last.marks += char;
      else clusters.push({ base: char, marks: "", isWordStart: clusters.length === 0 });
    }
    return clusters;
  });
}

const isHamza = ({ base, marks }: Cluster) => /[ءأإؤئ]/.test(base) || marks.includes("\u0654");
const isStill = ({ marks }: Cluster) => !VOWEL.test(marks) && !/[\u0651\u0670]/.test(marks);

function nunRule({ base, isWordStart }: Cluster): Rule | null {
  if (base === WASLA) return null; // нун получает гласную
  if ("ءأإهعحغخ".includes(base)) return "nun_izhar";
  // Внутри слова нун перед ي и و читается ясно, но к четырём правилам урока это не относится.
  if ("ينمولر".includes(base)) return isWordStart ? "nun_idgham" : null;
  return base === "ب" ? "nun_iqlab" : "nun_ikhfa";
}

function mimRule({ base }: Cluster): Rule {
  if (base === "م") return "mim_idgham";
  return base === "ب" ? "mim_ikhfa" : "mim_izhar";
}

/**
 * Мадд со знаком «мадда». null там, где по написанию вид не определить: мукаттаат, «йа» и «ха»
 * обращения (слитно написаны, но это отдельные слова), малые вав и йа.
 */
function longMadd(clusters: Cluster[], i: number): Rule | null {
  const cluster = clusters[i] as Cluster;
  const before = clusters[i - 1];
  const next = clusters.slice(i + 1).find((c) => !SILENT.test(c.marks));
  if (!next || /[\u06E5\u06E6]/.test(cluster.base)) return null;
  if (next.isWordStart) return isHamza(next) ? "madd_munfasil" : null;
  if (!isHamza(next)) return /[\u0651\u0652]/.test(next.marks) ? "madd_lazim" : null;
  const isParticle = cluster.base === "\u0640" && /[يه]/.test(before?.base ?? "");
  return isParticle ? null : "madd_muttasil";
}

function isNaturalMadd(cluster: Cluster, before: Cluster | undefined, next: Cluster | undefined) {
  const { base, marks } = cluster;
  if (marks.includes(MADDAH) || SILENT.test(marks) || cluster.isWordStart) return false;
  // Перед сукуном, ташдидом и соединительной хамзой долгота другая.
  if (next && (next.base === WASLA || /[\u0651\u0652]/.test(next.marks))) return false;
  if (marks.includes("\u0670")) return true;
  if (marks !== "" || !before) return false;
  const vowel = { ا: "\u064E", و: "\u064F", ي: "\u0650", ى: "\u0650" }[base];
  return vowel !== undefined && before.marks.includes(vowel);
}

/** Все правила таджвида, которые видны в записи этих слов подряд. */
export function rulesOf(words: QuranWord[]): Set<Rule> {
  const rules = new Set<Rule>();
  const clusters = clustersOf(words);
  for (const [i, cluster] of clusters.entries()) {
    const { base, marks } = cluster;
    const next = clusters[i + 1];
    const add = (rule: Rule | null) => {
      if (rule) rules.add(rule);
    };

    if (TANWIN.test(marks)) {
      // Алиф и йа после танвина не читаются.
      const following = clusters.slice(i + 1).find((c) => c.isWordStart);
      if (following) add(nunRule(following));
    } else if (base === "ن" && isStill(cluster) && next) add(nunRule(next));
    if (base === "م" && isStill(cluster) && !marks.includes(MADDAH) && next) add(mimRule(next));
    if ("قطبجد".includes(base) && marks.includes(SUKUN)) add("qalqala");
    if ("نم".includes(base) && marks.includes(SHADDA)) add("ghunna");
    if (marks.includes(MADDAH)) add(longMadd(clusters, i));
    if (isNaturalMadd(cluster, clusters[i - 1], next)) add("madd_natural");
  }
  for (const { trailingMark } of words) {
    const rule = trailingMark && STOPS[trailingMark];
    if (rule) rules.add(rule);
  }
  return rules;
}
