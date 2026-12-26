import nodemailer from "nodemailer";
import { logger } from "./logger";

export type Email = { to: string; subject: string; text: string };
export type SendEmail = (email: Email) => Promise<void>;

/** Без SMTP_URL (возможно только в разработке) текст письма выводится в лог, без адреса. */
export function createEmailSender(smtpUrl: string | undefined, from: string): SendEmail {
  if (!smtpUrl) {
    return async ({ subject, text }) => logger.info({ subject, text }, "email is not sent");
  }
  const transport = nodemailer.createTransport(smtpUrl);
  return async (email) => {
    try {
      await transport.sendMail({ from, ...email });
    } catch (err) {
      // Текст ошибки SMTP может содержать адрес получателя.
      const code = err instanceof Error && "code" in err ? err.code : "UNKNOWN";
      logger.error({ code }, "failed to send email");
    }
  };
}
