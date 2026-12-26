import { type LetterListResponse, letterSchema } from "@oxu/shared";
import { z } from "zod";
import letters from "../../../../../data/letters.json";
import type { Db } from "../../db/client";
import { listLetters, saveLetters } from "./repo";

export async function getLetters(db: Db): Promise<LetterListResponse> {
  return { letters: await listLetters(db) };
}

export async function seedLetters(db: Db) {
  const rows = z.array(letterSchema).length(29).parse(letters);
  await saveLetters(db, rows);
  return { letters: rows.length };
}
