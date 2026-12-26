import type { SessionResponse } from "@oxu/shared";
import { queryOptions, useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useSyncExternalStore } from "react";
import { resetSettings } from "@/features/settings/store";
import { request } from "@/lib/client";

type Session = { user: NonNullable<SessionResponse["user"]> };

/** null у гостя. Cookie сессии браузеру не видна, поэтому спрашиваем сервер. */
export const sessionQuery = queryOptions({
  queryKey: ["session"],
  queryFn: async (): Promise<Session | null> => {
    const { user } = await request<SessionResponse>("GET", "/v1/session");
    return user && { user };
  },
  staleTime: 5 * 60_000,
});

const noSubscription = () => () => {};

/**
 * Страница оживает позже общей оболочки, и ответ о сессии может прийти раньше этого. Поэтому
 * до оживления сессия считается неизвестной: иначе разметка разойдётся с присланной сервером.
 */
export function useSession() {
  const query = useQuery(sessionQuery);
  const isHydrated = useSyncExternalStore(
    noSubscription,
    () => true,
    () => false,
  );
  const { refetch } = query;
  if (!isHydrated) return { data: undefined, isPending: true, isError: false, refetch };
  return { data: query.data, isPending: query.isPending, isError: query.isError, refetch };
}

/** Убирает с устройства всё личное: следующий человек за ним не должен это увидеть. */
export function useForgetUser() {
  const queryClient = useQueryClient();
  return useCallback(async () => {
    await queryClient.cancelQueries();
    resetSettings();
    queryClient.removeQueries({ predicate: ({ queryKey }) => queryKey[0] !== "session" });
    queryClient.setQueryData(sessionQuery.queryKey, null);
  }, [queryClient]);
}
