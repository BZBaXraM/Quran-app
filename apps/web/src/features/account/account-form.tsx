"use client";

import { useTranslations } from "next-intl";
import { type ComponentProps, type FormEvent, type ReactNode, useId, useState } from "react";
import { useErrorText } from "@/lib/use-error-text";
import { PasswordInput } from "./password-input";

const FIELDS = {
  name: { type: "text", autoComplete: "name", maxLength: 80 },
  email: { type: "email", autoComplete: "email", maxLength: 254 },
  password: { type: "password", autoComplete: "current-password", maxLength: 128 },
  newPassword: {
    type: "password",
    autoComplete: "new-password",
    minLength: 8,
    maxLength: 128,
  },
} as const;
type Field = keyof typeof FIELDS;

type Props<F extends Field> = {
  fields: readonly F[];
  submitLabel: string;
  onSubmit: (values: Record<F, string>) => Promise<void>;
  children?: ReactNode;
};

const FieldInput = (props: ComponentProps<"input">) =>
  props.type === "password" ? <PasswordInput {...props} /> : <input {...props} />;

export function AccountForm<F extends Field>(props: Props<F>) {
  const { fields, submitLabel, onSubmit, children } = props;
  const t = useTranslations("account");
  const errorText = useErrorText();
  const id = useId();
  const [error, setError] = useState<{ text: string; field?: string }>();
  const [isPending, setIsPending] = useState(false);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const invalid = form.querySelector<HTMLInputElement>("input:invalid");
    if (invalid) {
      const kind = invalid.validity.valueMissing ? "required" : (invalid.name as Field);
      setError({
        text:
          kind === "email" || kind === "newPassword" ? t(`invalid.${kind}`) : t("invalid.required"),
        field: invalid.name,
      });
      invalid.focus();
      return;
    }
    setError(undefined);
    setIsPending(true);
    try {
      await onSubmit(Object.fromEntries(new FormData(form)) as Record<F, string>);
    } catch (err) {
      setError({ text: errorText(err) });
    } finally {
      setIsPending(false);
    }
  };

  return (
    // method="post": если скрипт ещё не загрузился, пароль не попадёт в адрес страницы.
    <form method="post" noValidate onSubmit={submit} className="flex flex-col gap-4">
      {fields.map((field) => (
        <div key={field} className="flex flex-col gap-1">
          <label htmlFor={`${id}-${field}`} className="text-muted text-sm">
            {t(field as Field)}
          </label>
          <FieldInput
            {...FIELDS[field]}
            id={`${id}-${field}`}
            name={field}
            required
            className="field"
            aria-invalid={error?.field === field}
            aria-describedby={error?.field === field ? `${id}-error` : undefined}
          />
        </div>
      ))}
      <p id={`${id}-error`} role="alert" className="text-danger empty:hidden">
        {error?.text}
      </p>
      <button type="submit" disabled={isPending} className="button-primary disabled:opacity-60">
        {isPending ? t("pending") : submitLabel}
      </button>
      {children}
    </form>
  );
}
