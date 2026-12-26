import type { AddressInfo } from "node:net";
import { createApp } from "../src/app";
import { createDb } from "../src/db/client";
import { parseEnv } from "../src/env";

export async function startTestServer({
  databaseUrl = parseEnv(process.env).DATABASE_URL,
  audioBaseUrl,
}: {
  databaseUrl?: string;
  audioBaseUrl?: string;
} = {}) {
  const db = createDb(databaseUrl);
  const server = createApp({ db, audioBaseUrl }).listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  const { port } = server.address() as AddressInfo;
  return {
    url: `http://localhost:${port}/api/v1`,
    async stop() {
      server.closeAllConnections();
      server.close();
      await db.$client.end({ timeout: 1 });
    },
  };
}
