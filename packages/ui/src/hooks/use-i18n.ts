"use client";

import { useLocale } from "next-intl";
import { useCallback, useState } from "react";

import { ENABLED_LOCALES, localeDirection, writeLocaleCookie, type Locale } from "../i18n/config";

/**
 * The current language and a way to change it. Changing writes the cookie
 * and refreshes, so server components re-render in the new language without
 * a full reload or a route change.
 */
export function useI18n() {
  const locale = useLocale() as Locale;
  const [switching, setSwitching] = useState(false);

  const setLocale = useCallback(
    (next: Locale) => {
      if (next === locale) return;
      setSwitching(true);
      writeLocaleCookie(next);
      // Reload the document instead of refreshing only the RSC tree. A full
      // request guarantees next-intl reads the new NEXT_LOCALE cookie in every app.
      window.location.reload();
    },
    [locale],
  );

  return { locale, locales: ENABLED_LOCALES, setLocale, switching, dir: localeDirection(locale) };
}
