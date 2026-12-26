"use client";

import type { CourseResponse, LessonStatus } from "@oxu/shared";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { Icon } from "@/components/icons";
import { useSession } from "@/features/account/session";

const ICONS = { passed: "check", available: "play", locked: "lock" } as const;

export function CourseList({ modules }: CourseResponse) {
  const t = useTranslations("course");
  const account = useTranslations("account");
  const { data: session, isPending, isError } = useSession();
  const isGuest = !isPending && !isError && !session;
  if (modules.length === 0) return <p className="text-muted">{t("empty")}</p>;

  return (
    <div className="flex flex-col gap-8">
      {isGuest && (
        <div className="flex flex-col items-start gap-3 rounded-xl border border-line bg-surface p-4">
          <p>{t("guest")}</p>
          <Link href="/qeydiyyat?next=/kurs" className="button">
            {account("signUp")}
          </Link>
        </div>
      )}
      {modules.map((module, i) => (
        <section key={module.slug} aria-labelledby={module.slug}>
          <h2 id={module.slug} className="font-semibold text-lg">
            <span className="block font-normal text-muted text-sm">
              {t("module", { number: i + 1 })}
            </span>
            {module.titleAz}
          </h2>
          <ol className="mt-3 flex flex-col gap-2">
            {module.lessons.map((lesson) => (
              <li key={lesson.slug}>
                <LessonRow {...lesson} />
              </li>
            ))}
          </ol>
          {session && module.status === "available" && (
            <Link href={`/kurs/test/${module.slug}`} className="button mt-3">
              {t("placement")}
            </Link>
          )}
        </section>
      ))}
    </div>
  );
}

function LessonRow({
  slug,
  titleAz,
  status,
}: {
  slug: string;
  titleAz: string;
  status: LessonStatus;
}) {
  const t = useTranslations("course");
  const content = (
    <>
      <span className={status === "locked" ? "" : "text-accent"}>
        <Icon name={ICONS[status]} />
      </span>
      <span className="flex-1">{titleAz}</span>
      <span className="text-muted text-sm">{t(status)}</span>
    </>
  );
  const className = "flex min-h-14 items-center gap-3 rounded-xl border px-4 py-2";
  if (status === "locked") {
    return <div className={`${className} border-line text-muted`}>{content}</div>;
  }
  return (
    <Link href={`/kurs/${slug}`} className={`${className} border-control bg-surface`}>
      {content}
    </Link>
  );
}
