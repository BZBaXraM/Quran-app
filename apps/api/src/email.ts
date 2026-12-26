import { logger } from "./logger";

const RESEND_URL = "https://api.resend.com/emails";

export type Email = { to: string; subject: string; text: string };
export type SendEmail = (email: Email) => Promise<void>;

/** Без ключа (возможно только в разработке) текст письма выводится в лог, без адреса. */
export function createEmailSender(
  apiKey: string | undefined,
  from: string,
  url = RESEND_URL,
): SendEmail {
  if (!apiKey) {
    return async ({ subject, text }) => logger.info({ subject, text }, "email is not sent");
  }
  return async (email) => {
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
        body: JSON.stringify({ from, ...email }),
        signal: AbortSignal.timeout(10_000),
      });
      if (res.ok) return;
      // В message бывает адрес, поэтому в лог идёт только название ошибки.
      const body = (await res.json().catch(() => null)) as { name?: unknown } | null;
      logger.error({ status: res.status, name: body?.name }, "failed to send email");
    } catch (err) {
      logger.error({ name: err instanceof Error ? err.name : "UNKNOWN" }, "failed to send email");
    }
  };
}
