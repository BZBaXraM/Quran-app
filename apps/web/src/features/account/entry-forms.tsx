"use client";

import { useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { readSettings } from "@/features/settings/store";
import { request } from "@/lib/client";
import { AccountForm } from "./account-form";
import { sessionQuery } from "./session";

const linkClass = "inline-flex min-h-11 items-center underline";

function useEnter(next: string) {
  const queryClient = useQueryClient();
  const router = useRouter();
  return async () => {
    await queryClient.fetchQuery({ ...sessionQuery, staleTime: 0 });
    router.replace(next);
  };
}

export function SignInForm({ next }: { next: string }) {
  const t = useTranslations("account");
  const enter = useEnter(next);
  return (
    <AccountForm
      fields={["email", "password"]}
      submitLabel={t("signIn")}
      onSubmit={async (body) => {
        await request("POST", "/auth/sign-in/email", { body });
        await enter();
      }}
    >
      <p className="flex flex-wrap gap-x-6">
        <Link className={linkClass} href={`/qeydiyyat?next=${encodeURIComponent(next)}`}>
          {t("signUp")}
        </Link>
        <Link className={linkClass} href="/sifre-berpa">
          {t("forgot")}
        </Link>
      </p>
    </AccountForm>
  );
}

export function SignUpForm({ next }: { next: string }) {
  const t = useTranslations("account");
  const enter = useEnter(next);
  return (
    <AccountForm
      fields={["name", "email", "newPassword"]}
      submitLabel={t("signUp")}
      onSubmit={async ({ name, email, newPassword }) => {
        const body = { name, email, password: newPassword };
        await request("POST", "/auth/sign-up/email", { body });
        // Настройки, выбранные гостем, переходят в аккаунт. Если не вышло, вход важнее.
        await request("PATCH", "/v1/settings", { body: readSettings() }).catch(() => undefined);
        await enter();
      }}
    >
      <p>
        <Link className={linkClass} href={`/giris?next=${encodeURIComponent(next)}`}>
          {t("haveAccount")}
        </Link>
      </p>
    </AccountForm>
  );
}

export function RequestResetForm() {
  const t = useTranslations("account");
  const [isSent, setIsSent] = useState(false);
  if (isSent) return <p role="status">{t("resetSent")}</p>;
  return (
    <AccountForm
      fields={["email"]}
      submitLabel={t("sendReset")}
      onSubmit={async (body) => {
        await request("POST", "/auth/request-password-reset", { body });
        setIsSent(true);
      }}
    />
  );
}

export function NewPasswordForm({ token }: { token: string }) {
  const t = useTranslations("account");
  const [isDone, setIsDone] = useState(false);
  if (isDone) {
    return (
      <div role="status" className="flex flex-col items-start gap-4">
        <p>{t("resetDone")}</p>
        <Link className="button-primary" href="/giris">
          {t("signIn")}
        </Link>
      </div>
    );
  }
  return (
    <AccountForm
      fields={["newPassword"]}
      submitLabel={t("savePassword")}
      onSubmit={async ({ newPassword }) => {
        await request("POST", "/auth/reset-password", { body: { newPassword, token } });
        setIsDone(true);
      }}
    >
      <Link className={linkClass} href="/sifre-berpa">
        {t("newLink")}
      </Link>
    </AccountForm>
  );
}
