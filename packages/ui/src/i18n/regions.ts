"use client";

import { useLocale } from "next-intl";
import { useMemo } from "react";

/**
 * Country and territory names in the reader's language, from the browser's
 * own `Intl.DisplayNames`: every ISO region in every language we ship,
 * without a dictionary of our own. Falls back to the English name given.
 */
export const useRegionName = () => {
  const locale = useLocale();
  return useMemo(() => {
    let names: Intl.DisplayNames | null = null;
    try {
      names = new Intl.DisplayNames([locale], { type: "region" });
    } catch {
      names = null;
    }
    return (iso2: string, fallback: string) => {
      try {
        return names?.of(iso2.toUpperCase()) ?? fallback;
      } catch {
        return fallback;
      }
    };
  }, [locale]);
};
