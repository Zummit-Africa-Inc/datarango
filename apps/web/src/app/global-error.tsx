"use client";

import { GlobalErrorPage } from "@datarango/ui";
import { fontVariables } from "@datarango/ui/fonts";

import "./globals.css";

export default function GlobalError({ reset }: { error: Error; reset: () => void }) {
  return <GlobalErrorPage className={fontVariables} homeHref="/dashboard" reset={reset} />;
}
