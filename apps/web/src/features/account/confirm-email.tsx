"use client";

import { useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { readSettings } from "@/features/settings/store";
import { ClientError, request } from "@/lib/client";
import { useErrorText } from "@/lib/use-error-text";
import { AccountForm } from "./account-form";
import { sessionQuery } from "./session";

/** Адрес, куда ученик вернётся после письма. API возьмёт из него next для ссылки. */
export const confirmPath = (next: string) => `/email-tesdiq?next=${encodeURIComponent(next)}`;

/** Письмо отправлено, ждём подтверждения. */
export function ConfirmNotice({ email, next }: { email: string; next: string }) {
  const t = useTranslations("account");
  const errorText = useErrorText();
  const [status, setStatus] = useState<"idle" | "pending" | "sent">("idle");
  const [error, setError] = useState<string>();

  const resend = async () => {
    setError(undefined);
    setStatus("pending");
    try {
      const body = { email, callbackURL: confirmPath(next) };
      await request("POST", "/auth/send-verification-email", { body });
      setStatus("sent");
    } catch (err) {
      setError(errorText(err));
      setStatus("idle");
    }
  };

  return (
    <div className="flex flex-col items-start gap-4">
      <p role="status" className="wrap-anywhere">
        {t("confirmSent", { email })}
      </p>
      <p className="text-muted">{t("confirmHint")}</p>
      <button
        type="button"
        className="button disabled:opacity-60"
        disabled={status === "pending"}
        onClick={resend}
      >
        {t(status === "pending" ? "pending" : "confirmResend")}
      </button>
      <p role="status" className="empty:hidden">
        {status === "sent" && t("confirmResent")}
      </p>
      <p role="alert" className="text-danger empty:hidden">
        {error}
      </p>
    </div>
  );
}

/** Подтверждает по кнопке, а не сразу: почтовые программы сами открывают ссылки из писем. */
export function ConfirmEmailForm({ token, next }: { token: string; next: string }) {
  const t = useTranslations("account");
  const queryClient = useQueryClient();
  const router = useRouter();
  const [isDone, setIsDone] = useState(false);

  const signInLink = (
    <Link className="button" href={`/giris?next=${encodeURIComponent(next)}`}>
      {t("signIn")}
    </Link>
  );
  if (isDone) {
    return (
      <div role="status" className="flex flex-col items-start gap-4">
        <p>{t("confirmDone")}</p>
        {signInLink}
      </div>
    );
  }
  return (
    <AccountForm
      fields={[]}
      submitLabel={t("confirmSubmit")}
      onSubmit={async () => {
        try {
          await request("GET", `/auth/verify-email?token=${encodeURIComponent(token)}`);
        } catch (err) {
          // Истёкшая и испорченная ссылка для ученика одно и то же.
          if (err instanceof ClientError && err.status === 401) {
            throw new ClientError(401, "INVALID_TOKEN");
          }
          throw err;
        }
        // Настройки, выбранные гостем, переходят в аккаунт. Если не вышло, вход важнее.
        await request("PATCH", "/v1/settings", { body: readSettings() }).catch(() => undefined);
        // Повторное нажатие на старую ссылку в аккаунт не впускает.
        const session = await queryClient.fetchQuery({ ...sessionQuery, staleTime: 0 });
        if (session) router.replace(next);
        else setIsDone(true);
      }}
    >
      <p>{t("confirmOld")}</p>
      {signInLink}
    </AccountForm>
  );
}
