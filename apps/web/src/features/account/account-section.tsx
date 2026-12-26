"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { QueryError } from "@/components/query-error";
import { request } from "@/lib/client";
import { useErrorText } from "@/lib/use-error-text";
import { AccountForm } from "./account-form";
import { useForgetUser, useSession } from "./session";

export function AccountSection() {
  const t = useTranslations("account");
  const errorText = useErrorText();
  const router = useRouter();
  const session = useSession();
  const forgetUser = useForgetUser();
  const [error, setError] = useState<string>();

  if (session.isPending) return <div className="skeleton h-24" />;
  if (session.isError) return <QueryError onRetry={() => session.refetch()} />;
  if (!session.data) {
    return (
      <>
        <p className="mb-4 text-muted">{t("guest")}</p>
        <p className="flex flex-wrap gap-3">
          <Link className="button-primary" href="/giris?next=/parametrler">
            {t("signIn")}
          </Link>
          <Link className="button" href="/qeydiyyat?next=/parametrler">
            {t("signUp")}
          </Link>
        </p>
      </>
    );
  }

  const signOut = async () => {
    setError(undefined);
    try {
      await request("POST", "/auth/sign-out", { body: {} });
      await forgetUser();
    } catch (err) {
      setError(errorText(err));
    }
  };

  const { name, email, role } = session.data.user;
  return (
    <div className="flex flex-col items-start gap-4">
      <p className="wrap-anywhere">
        {name}
        <br />
        <span className="text-muted">{email}</span>
      </p>
      {role === "admin" && (
        <Link className="button" href="/admin">
          {t("admin")}
        </Link>
      )}
      <button type="button" className="button" onClick={signOut}>
        {t("signOut")}
      </button>
      <p role="alert" className="text-danger empty:hidden">
        {error}
      </p>
      <details className="w-full">
        <summary className="inline-flex min-h-11 cursor-pointer items-center text-danger underline">
          {t("delete")}
        </summary>
        <p className="mb-4">{t("deleteWarning")}</p>
        <AccountForm
          fields={["password"]}
          submitLabel={t("deleteConfirm")}
          onSubmit={async (body) => {
            await request("DELETE", "/v1/account", { body });
            await forgetUser();
            router.replace("/");
          }}
        />
      </details>
    </div>
  );
}
