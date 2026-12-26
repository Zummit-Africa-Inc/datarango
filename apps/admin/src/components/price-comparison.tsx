"use client";

import { useTranslations } from "next-intl";

import { comparePrices } from "@datarango/ui";

import { formatMoney } from "@/hooks/operations";

/** Shortest reason the billing service accepts for a negotiated price. */
export const OVERRIDE_REASON_MIN = 10;

/** The standard price and a negotiated one side by side, per seat and per period. */
export const PriceComparison = ({
  standardMinor,
  negotiatedMinor,
  seats,
  currency,
  interval,
}: {
  standardMinor: number;
  negotiatedMinor: number;
  seats: number;
  currency: string;
  interval: string;
}) => {
  const t = useTranslations("admin.priceOverride");
  const comparison = comparePrices(standardMinor, negotiatedMinor, seats);
  const signed = (value: number) =>
    `${value < 0 ? "−" : value > 0 ? "+" : ""}${formatMoney(Math.abs(value), currency)}`;

  return (
    <div className="border-border rounded-xs border p-4">
      <h3 className="text-foreground text-xs font-medium">{t("compareTitle")}</h3>
      <table className="mt-2 w-full text-sm">
        <thead>
          <tr className="text-muted-foreground text-xs">
            <th className="py-1 text-start font-normal" />
            <th className="py-1 text-end font-normal">{t("standard")}</th>
            <th className="py-1 text-end font-normal">{t("negotiated")}</th>
            <th className="py-1 text-end font-normal">{t("difference")}</th>
          </tr>
        </thead>
        <tbody className="mono-data">
          <tr>
            <th className="text-muted-foreground py-1 text-start text-xs font-normal">
              {t("perSeat")}
            </th>
            <td className="py-1 text-end">{formatMoney(standardMinor, currency)}</td>
            <td className="py-1 text-end">{formatMoney(negotiatedMinor, currency)}</td>
            <td className="py-1 text-end">
              {signed(comparison.differencePerSeatMinor)}
              {comparison.percent !== null &&
                ` (${comparison.percent > 0 ? "+" : ""}${comparison.percent}%)`}
            </td>
          </tr>
          <tr>
            <th className="text-muted-foreground py-1 text-start text-xs font-normal">
              {t("periodTotal", { seats, interval })}
            </th>
            <td className="py-1 text-end">
              {formatMoney(comparison.standardTotalMinor, currency)}
            </td>
            <td className="py-1 text-end">
              {formatMoney(comparison.negotiatedTotalMinor, currency)}
            </td>
            <td className="py-1 text-end">{signed(comparison.differenceTotalMinor)}</td>
          </tr>
        </tbody>
      </table>
      {comparison.moreThanHalfOff && (
        <p className="text-warning mt-2 text-xs" role="status">
          {t("warnHalfOff")}
        </p>
      )}
    </div>
  );
};
