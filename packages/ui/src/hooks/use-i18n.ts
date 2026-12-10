"use client";

import { useLocale } from "next-intl";
import { useRouter } from "next/navigation";
import { useCallback, useTransition } from "react";

import { ENABLED_LOCALES, localeDirection, writeLocaleCookie, type Locale } from "../i18n/config";

/**
 * The current language and a way to change it. Changing writes the cookie
 * and refreshes, so server components re-render in the new language without
 * a full reload or a route change.
 */
export function useI18n() {
  const locale = useLocale() as Locale;
  const router = useRouter();
  const [switching, startTransition] = useTransition();

  const setLocale = useCallback(
    (next: Locale) => {
      if (next === locale) return;
      writeLocaleCookie(next);
      startTransition(() => router.refresh());
    },
    [locale, router],
  );

  return { locale, locales: ENABLED_LOCALES, setLocale, switching, dir: localeDirection(locale) };
}
