import { createAccessTokens } from "./access-token";
import { createApp } from "./app";
import { createAuth } from "./auth";
import { createDb } from "./db/client";
import { createEmailSender } from "./email";
import { parseEnv } from "./env";
import { logger } from "./logger";
import { createRevalidate } from "./revalidate";

const env = parseEnv(process.env);
const db = createDb(env.DATABASE_URL);

const access = createAccessTokens(env.BETTER_AUTH_SECRET, env.BETTER_AUTH_URL);
const auth = createAuth({
  db,
  access,
  secret: env.BETTER_AUTH_SECRET,
  baseUrl: env.BETTER_AUTH_URL,
  sendEmail: createEmailSender(env.RESEND_API_KEY, env.EMAIL_FROM),
});
const app = createApp({
  db,
  auth,
  access,
  audioBaseUrl: env.AUDIO_BASE_URL,
  trustProxy: env.TRUST_PROXY,
  uploadDir: env.UPLOAD_DIR,
  revalidate: createRevalidate(env.WEB_INTERNAL_URL, env.REVALIDATE_SECRET),
});

const server = app.listen(env.API_PORT, (err) => {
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
