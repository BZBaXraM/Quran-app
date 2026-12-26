"use client";

import type { AyahPlace } from "@oxu/shared";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { QueryError } from "@/components/query-error";
import { useSession } from "@/features/account/session";
import { positionQuery } from "./position";
import { bookmarksQuery } from "./use-bookmarks";

const placeHref = ({ surahId, number }: AyahPlace) => `/quran/${surahId}#ayah-${number}`;

/** Место чтения и закладки ученика. Гостю ничего не показывает. */
export function SavedPlaces() {
  const t = useTranslations("places");
  const { data: session } = useSession();
  const enabled = Boolean(session);
  const position = useQuery({ ...positionQuery, enabled });
  const bookmarks = useQuery({ ...bookmarksQuery, enabled });

  if (!session) return null;
  if (position.isPending || bookmarks.isPending) return <div className="skeleton mb-6 h-28" />;
  if (position.isError || bookmarks.isError) {
    const retry = () => Promise.all([position.refetch(), bookmarks.refetch()]);
    return (
      <div className="mb-6">
        <QueryError onRetry={retry} />
      </div>
    );
  }

  const label = (place: AyahPlace) =>
    t("place", { surah: place.surahNameAz, number: place.number });
  const last = position.data.position;
  return (
    <div className="mb-6 flex flex-col gap-4">
      {last && (
        <Link
          href={placeHref(last)}
          className="flex min-h-11 flex-wrap items-center justify-between gap-x-4 rounded-xl border border-accent bg-surface p-4"
        >
          <span className="font-semibold text-accent">{t("continue")}</span>
          <span>{label(last)}</span>
        </Link>
      )}
      <section aria-labelledby="bookmarks">
        <h2 id="bookmarks" className="mb-2 font-semibold">
          {t("bookmarks")}
        </h2>
        {bookmarks.data.bookmarks.length === 0 ? (
          <p className="text-muted">{t("noBookmarks")}</p>
        ) : (
          <ul className="flex max-h-40 flex-wrap gap-2 overflow-y-auto">
            {bookmarks.data.bookmarks.map((place) => (
              <li key={place.ayahId}>
                <Link href={placeHref(place)} className="button">
                  {label(place)}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
