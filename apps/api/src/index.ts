import { createApp } from "./app";
import { createDb } from "./db/client";
import { parseEnv } from "./env";
import { logger } from "./logger";

const env = parseEnv(process.env);
const db = createDb(env.DATABASE_URL);

const server = createApp({ db, audioBaseUrl: env.AUDIO_BASE_URL }).listen(env.API_PORT, (err) => {
  if (err) {
    logger.fatal({ err }, "failed to start");
    process.exit(1);
  }
  logger.info({ port: env.API_PORT }, "api is listening");
});

function shutdown() {
  server.close(async () => {
    await db.$client.end({ timeout: 5 });
    process.exit(0);
  });
}
process.once("SIGINT", shutdown);
process.once("SIGTERM", shutdown);
