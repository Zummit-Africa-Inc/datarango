"use client";

import { ErrorPage } from "@datarango/ui";

export default function RouteError({ reset }: { error: Error; reset: () => void }) {
  return <ErrorPage homeHref="/dashboard" reset={reset} />;
}
