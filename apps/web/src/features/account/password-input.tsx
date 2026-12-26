"use client";

import { useTranslations } from "next-intl";
import { type ComponentProps, useState } from "react";
import { Icon } from "@/components/icons";

/** Поле пароля с кнопкой, которая показывает введённое. */
export function PasswordInput({ id, className, ...props }: ComponentProps<"input">) {
  const t = useTranslations("account");
  const [isShown, setIsShown] = useState(false);
  return (
    <span className="relative block">
      <input
        {...props}
        id={id}
        type={isShown ? "text" : "password"}
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        className={`${className ?? ""} w-full pr-12`}
      />
      <button
        type="button"
        aria-label={t("showPassword")}
        aria-pressed={isShown}
        aria-controls={id}
        onClick={() => setIsShown(!isShown)}
        className="absolute inset-y-0 right-0 inline-flex w-11 items-center justify-center text-muted"
      >
        <Icon name={isShown ? "eyeOff" : "eye"} />
      </button>
    </span>
  );
}
