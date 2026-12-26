/** Правила, которые урок может спросить. Названия лежат в messages/az.json, раздел rules. */
export const RULES = [
  "nun_izhar",
  "nun_idgham",
  "nun_iqlab",
  "nun_ikhfa",
  "mim_izhar",
  "mim_idgham",
  "mim_ikhfa",
  "qalqala",
  "ghunna",
  "madd_natural",
  "madd_muttasil",
  "madd_munfasil",
  "madd_lazim",
  "stop_must",
  "stop_better",
  "stop_may",
  "go_better",
  "stop_never",
  "stop_one",
] as const;
export type Rule = (typeof RULES)[number];
