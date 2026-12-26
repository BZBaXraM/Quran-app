import { notFound, redirect } from "next/navigation";

/** Гостя отправляет войти. Остальным без роли админки как будто нет. */
export function adminData<R extends { status: string }>(
  result: R,
  path: string,
): Extract<R, { status: "ok"; data: unknown }>["data"] {
  if (result.status === "guest") redirect(`/giris?next=${encodeURIComponent(path)}`);
  if (result.status !== "ok") notFound();
  return (result as Extract<R, { status: "ok"; data: unknown }>).data;
}
