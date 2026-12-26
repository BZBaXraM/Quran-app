import type { ReadingPositionResponse } from "@oxu/shared";
import { queryOptions } from "@tanstack/react-query";
import { request } from "@/lib/client";

export const positionQuery = queryOptions({
  queryKey: ["reading-position"],
  queryFn: () => request<ReadingPositionResponse>("GET", "/v1/reading-position"),
});
