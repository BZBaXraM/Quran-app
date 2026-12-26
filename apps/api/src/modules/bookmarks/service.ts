import type { BookmarksResponse } from "@oxu/shared";
import type { Db } from "../../db/client";
import { assertAyahExists } from "../quran/service";
import * as repo from "./repo";

export async function getBookmarks(db: Db, userId: string): Promise<BookmarksResponse> {
  return { bookmarks: await repo.listBookmarks(db, userId) };
}

export async function addBookmark(db: Db, userId: string, ayahId: number) {
  assertAyahExists(ayahId);
  await repo.addBookmark(db, userId, ayahId);
}

export async function removeBookmark(db: Db, userId: string, ayahId: number) {
  assertAyahExists(ayahId);
  await repo.removeBookmark(db, userId, ayahId);
}
