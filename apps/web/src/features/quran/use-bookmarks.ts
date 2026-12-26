import type { BookmarksResponse } from "@oxu/shared";
import { queryOptions, useQuery, useQueryClient } from "@tanstack/react-query";
import { usePathname, useRouter } from "next/navigation";
import { type RefObject, useEffect, useState } from "react";
import { sessionQuery, useSession } from "@/features/account/session";
import { request } from "@/lib/client";
import { useErrorText } from "@/lib/use-error-text";

export const bookmarksQuery = queryOptions({
  queryKey: ["bookmarks"],
  queryFn: () => request<BookmarksResponse>("GET", "/v1/bookmarks"),
});

/** Кнопки закладок отрисованы на сервере, поэтому состояние пишем атрибутом прямо в DOM. */
export function useBookmarkButtons(root: RefObject<HTMLElement | null>) {
  const queryClient = useQueryClient();
  const router = useRouter();
  const pathname = usePathname();
  const errorText = useErrorText();
  const { data: session } = useSession();
  const { data } = useQuery({ ...bookmarksQuery, enabled: Boolean(session) });
  const [error, setError] = useState<string>();

  useEffect(() => {
    const saved = new Set(session ? data?.bookmarks.map(({ ayahId }) => String(ayahId)) : []);
    for (const button of root.current?.querySelectorAll("[data-bookmark]") ?? []) {
      const isSaved = saved.has(button.getAttribute("data-bookmark") ?? "");
      button.setAttribute("aria-pressed", String(isSaved));
    }
  }, [root, session, data]);

  const toggle = async (ayahId: number) => {
    const button = root.current?.querySelector(`[data-bookmark="${ayahId}"]`);
    if (!button || button.hasAttribute("data-busy")) return;
    setError(undefined);
    button.toggleAttribute("data-busy", true);
    const wasSaved = button.getAttribute("aria-pressed") === "true";
    try {
      if (!(await queryClient.ensureQueryData(sessionQuery))) {
        const next = `${pathname}#${button.closest(".ayah")?.id}`;
        router.push(`/giris?next=${encodeURIComponent(next)}`);
        return;
      }
      button.setAttribute("aria-pressed", String(!wasSaved));
      await request(wasSaved ? "DELETE" : "PUT", `/v1/bookmarks/${ayahId}`);
      await queryClient.invalidateQueries({ queryKey: bookmarksQuery.queryKey });
    } catch (err) {
      button.setAttribute("aria-pressed", String(wasSaved));
      setError(errorText(err));
    } finally {
      button.removeAttribute("data-busy");
    }
  };

  return { toggle, error };
}
