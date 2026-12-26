import type { ReadingPositionResponse } from "@oxu/shared";
import type { Db } from "../../db/client";
import { assertAyahExists } from "../quran/service";
import * as repo from "./repo";

export async function getPosition(db: Db, userId: string): Promise<ReadingPositionResponse> {
  return { position: await repo.findPosition(db, userId) };
}

export async function savePosition(db: Db, userId: string, ayahId: number) {
  assertAyahExists(ayahId);
  await repo.savePosition(db, userId, ayahId);
}
