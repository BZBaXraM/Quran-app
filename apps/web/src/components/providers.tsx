"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { type ReactNode, useState } from "react";
import { SettingsSync } from "@/features/settings/use-settings";
import { ClientError } from "@/lib/client";

export function Providers({ children }: { children: ReactNode }) {
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            // Ответ 4xx повтор не исправит.
            retry: (count, err) =>
              count < 2 && !(err instanceof ClientError && err.status >= 400 && err.status < 500),
          },
        },
      }),
  );
  return (
    <QueryClientProvider client={client}>
      <SettingsSync />
      {children}
    </QueryClientProvider>
  );
}
