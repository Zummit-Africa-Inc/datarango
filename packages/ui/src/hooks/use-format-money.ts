"use client";

import { useLocale } from "next-intl";
import { useCallback } from "react";

import { formatMoney } from "../lib/pricing";

/**
 * `formatMoney` in the reader's locale: "₦12,500" in English, "12 500 ₦" in
 * French. Use it instead of calling `formatMoney` with its en-GB default.
 */
export const useFormatMoney = () => {
  const locale = useLocale();
  return useCallback(
    (amountMinor: number, currency: string) => formatMoney(amountMinor, currency, locale),
    [locale],
  );
};
