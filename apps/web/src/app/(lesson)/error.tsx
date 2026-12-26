"use client";

import type { ComponentProps } from "react";
import ErrorPage from "../(main)/error";

export default function LessonError(props: ComponentProps<typeof ErrorPage>) {
  return (
    <main className="mx-auto max-w-xl px-4 pt-6">
      <ErrorPage {...props} />
    </main>
  );
}
