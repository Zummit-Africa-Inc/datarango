import { headers } from "next/headers";

import type { BookBand, BookPlan } from "@datarango/ui";

export interface PriceBook {
  plans: BookPlan[];
  seatBands: BookBand[];
}

const gatewayUrl = () =>
  process.env.API_URL ?? process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8080";

/**
 * The prices on sale, for the signed-out pricing pages. Cached for five
 * minutes, so a price changed in admin shows here within that time.
 *
 * Returns null when they can't be read: the page then describes the plans
 * without a figure rather than showing one that may be wrong.
 */
export const getPriceBook = async (): Promise<PriceBook | null> => {
  try {
    const response = await fetch(`${gatewayUrl()}/economy/public/price-book`, {
      next: { revalidate: 300 },
      signal: AbortSignal.timeout(4000),
    });
    if (!response.ok) return null;
    const body = (await response.json()) as Partial<PriceBook>;
    if (!Array.isArray(body.plans) || !Array.isArray(body.seatBands)) return null;
    return { plans: body.plans, seatBands: body.seatBands };
  } catch {
    return null;
  }
};

/**
 * The currency to show first: dollars to a visitor known to be outside
 * Nigeria, naira otherwise. Only a first guess; the page has a switch, and
 * the buyer picks the currency they are charged in.
 */
export const guessCurrency = async (): Promise<"NGN" | "USD"> => {
  const country = (await headers()).get("x-vercel-ip-country");
  return country && country !== "NG" ? "USD" : "NGN";
};
