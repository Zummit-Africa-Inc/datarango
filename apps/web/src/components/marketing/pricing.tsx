"use client";

import { useMessages, useTranslations } from "next-intl";
import { Building2, Check, GraduationCap, User } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
  Button,
  FadeIn,
  Stagger,
  StaggerItem,
  bandsIn,
  cn,
  lowestBandPrice,
  tierPrice,
  useFormatMoney,
} from "@datarango/ui";

import type { PriceBook } from "@/lib/price-book";

/* ---------------------------------- plans ---------------------------------- */

const PLANS = [
  { key: "individuals", icon: User, href: "/signup", highlight: false },
  { key: "teams", icon: Building2, href: "/signup?intent=org", highlight: true },
  { key: "enterprise", icon: GraduationCap, href: "/contact", highlight: false },
] as const;

type Interval = "monthly" | "yearly";
type PlanKey = (typeof PLANS)[number]["key"];

/** A row of buttons of which one is on. */
const Switch = <T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}) => (
  <div className="border-border flex rounded-full border p-1" role="group" aria-label={label}>
    {options.map((o) => (
      <Button
        key={o.value}
        type="button"
        size="sm"
        variant={o.value === value ? "default" : "ghost"}
        className="rounded-full"
        aria-pressed={o.value === value}
        onClick={() => onChange(o.value)}
      >
        {o.label}
      </Button>
    ))}
  </div>
);

/**
 * The three ways to pay, with the prices on sale. Without a price book (it
 * couldn't be read) the cards keep their wording and show no figures.
 * `showBands` adds the Enterprise table.
 */
export const PricingPlans = ({
  book,
  initialCurrency,
  showBands = false,
}: {
  book: PriceBook | null;
  initialCurrency: string;
  showBands?: boolean;
}) => {
  const t = useTranslations("pricing");
  const { plans } = useMessages().pricing;
  const formatMoney = useFormatMoney();
  const currencies = [
    ...new Set((book?.plans ?? []).filter((p) => p.tier === "individual").map((p) => p.currency)),
  ].sort();
  const [picked, setPicked] = useState(initialCurrency);
  const currency = currencies.includes(picked) ? picked : currencies[0];
  const [interval, setInterval] = useState<Interval>("monthly");

  /** The figure on a card with the lines under it, or null to keep the card's own wording. */
  const priceOf = (key: PlanKey): { price: string; period: string; notes: string[] } | null => {
    if (!book || !currency) return null;
    const money = (minor: number) => formatMoney(minor, currency);

    if (key === "enterprise") {
      const lowest = lowestBandPrice(book.seatBands, currency);
      return lowest == null
        ? null
        : {
            price: t("prices.from", { price: money(lowest) }),
            period: t("prices.perSeat"),
            notes: [t("prices.billedYearly"), t("prices.exclVat")],
          };
    }

    const price = tierPrice(
      book.plans,
      key === "teams" ? "teams" : "individual",
      currency,
      interval,
    );
    if (!price) return null;
    const yearly =
      price.perYearMinor == null
        ? []
        : [
            t(key === "teams" ? "prices.yearlyTotalSeat" : "prices.yearlyTotal", {
              price: money(price.perYearMinor),
            }),
          ];
    if (key === "teams") {
      return {
        price: money(price.perMonthMinor),
        period: t("prices.perSeat"),
        notes: [...yearly, t("prices.exclVat")],
      };
    }
    const student = tierPrice(book.plans, "student", currency, interval);
    return {
      price: money(price.perMonthMinor),
      period: t("prices.perMonth"),
      notes: [
        ...yearly,
        t("prices.inclVat"),
        ...(student ? [t("prices.student", { price: money(student.perMonthMinor) })] : []),
      ],
    };
  };

  const bands = book && currency ? bandsIn(book.seatBands, currency) : [];

  return (
    <section className="container mx-auto px-4 pb-24 lg:px-8">
      {currency && (
        <div className="mb-8 flex flex-wrap items-center justify-center gap-3">
          <Switch
            label={t("prices.billing")}
            options={[
              { value: "monthly", label: t("prices.monthly") },
              { value: "yearly", label: t("prices.yearly") },
            ]}
            value={interval}
            onChange={setInterval}
          />
          {currencies.length > 1 && (
            <Switch
              label={t("prices.currency")}
              options={currencies.map((c) => ({ value: c, label: c }))}
              value={currency}
              onChange={setPicked}
            />
          )}
        </div>
      )}
      <Stagger className="grid gap-6 lg:grid-cols-3">
        {PLANS.map((plan) => {
          const live = priceOf(plan.key);
          return (
            <StaggerItem
              className={cn(
                "flex flex-col rounded-3xl border p-8",
                plan.highlight
                  ? "bg-band text-on-band border-transparent shadow-(--shadow-high)"
                  : "border-border bg-card",
              )}
              key={plan.key}
            >
              <plan.icon
                className={cn("size-8", plan.highlight ? "text-on-band" : "text-primary")}
                strokeWidth={1.5}
              />
              <h2
                className={cn(
                  "font-display mt-5 text-xl font-semibold",
                  plan.highlight && "text-on-band",
                )}
              >
                {t(`plans.${plan.key}.name`)}
              </h2>
              <p className="mt-4">
                <span className="font-mono text-3xl">
                  {live?.price ?? t(`plans.${plan.key}.price`)}
                </span>{" "}
                <span
                  className={cn(
                    "text-sm",
                    plan.highlight ? "text-on-band-muted" : "text-foreground-muted",
                  )}
                >
                  {live?.period ?? t(`plans.${plan.key}.period`)}
                </span>
              </p>
              {live?.notes.map((note) => (
                <p
                  key={note}
                  className={cn(
                    "mt-1 text-sm",
                    plan.highlight ? "text-on-band-muted" : "text-foreground-muted",
                  )}
                >
                  {note}
                </p>
              ))}
              <p
                className={cn(
                  "mt-4 text-sm leading-relaxed",
                  plan.highlight ? "text-on-band-muted" : "text-foreground-muted",
                )}
              >
                {t(`plans.${plan.key}.description`)}
              </p>
              <ul className="mt-6 flex-1 space-y-3">
                {Object.values(plans[plan.key].features).map((feature) => (
                  <li className="flex items-start gap-x-2.5 text-sm" key={feature}>
                    <Check
                      className={cn(
                        "mt-0.5 size-4 shrink-0",
                        plan.highlight ? "text-on-band" : "text-primary",
                      )}
                    />
                    <span className={plan.highlight ? "text-on-band" : undefined}>{feature}</span>
                  </li>
                ))}
              </ul>
              <Button
                asChild
                className="mt-8 h-11 w-full rounded-full"
                variant={plan.highlight ? "default-inverse" : "secondary"}
              >
                <Link href={plan.href}>{t(`plans.${plan.key}.cta`)}</Link>
              </Button>
              {plan.key === "individuals" && live && (
                <Button asChild className="mt-2 h-11 w-full rounded-full" variant="ghost">
                  <Link href="/dashboard/settings?tab=billing">{t("prices.subscribe")}</Link>
                </Button>
              )}
            </StaggerItem>
          );
        })}
      </Stagger>
      {currency && (
        <FadeIn className="text-foreground-muted mx-auto mt-6 max-w-2xl text-center text-sm">
          {t("prices.currencyNote")}
        </FadeIn>
      )}
      {showBands && currency && bands.length > 0 && (
        <FadeIn className="mx-auto mt-16 max-w-3xl">
          <h2 className="font-display text-2xl font-semibold tracking-tight">
            {t("prices.bandsTitle")}
          </h2>
          <p className="text-foreground-muted mt-2 text-sm">{t("prices.bandsLede")}</p>
          <div className="border-border mt-6 overflow-x-auto rounded-xl border">
            <table className="w-full text-sm">
              <thead className="border-border border-b">
                <tr>
                  <th className="px-4 py-3 text-start font-medium" scope="col">
                    {t("prices.seats")}
                  </th>
                  <th className="px-4 py-3 text-end font-medium" scope="col">
                    {t("prices.bandPrice")}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-border divide-y">
                {bands.map((b) => (
                  <tr key={b.code}>
                    <th className="px-4 py-3 text-start font-normal" scope="row">
                      {b.maxSeats == null
                        ? t("prices.seatsUp", { min: b.minSeats })
                        : t("prices.seatsRange", { min: b.minSeats, max: b.maxSeats })}
                    </th>
                    <td className="px-4 py-3 text-end tabular-nums">
                      {b.unitAmountMinor == null ? (
                        <Link className="text-primary underline underline-offset-4" href="/contact">
                          {t("prices.talkToSales")}
                        </Link>
                      ) : (
                        formatMoney(b.unitAmountMinor, currency)
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-foreground-muted mt-3 text-sm">{t("prices.bandsNote")}</p>
        </FadeIn>
      )}
      <FadeIn className="text-foreground-muted mx-auto mt-10 max-w-2xl text-center text-sm">
        {t("footnote")}
      </FadeIn>
    </section>
  );
};

/* ----------------------------------- FAQ ------------------------------------ */

export const PricingFaq = () => {
  const t = useTranslations("pricing");
  const faqs = Object.values(useMessages().pricing.faq);
  return (
    <section className="border-border border-t">
      <div className="container mx-auto grid gap-12 px-4 py-24 lg:grid-cols-3 lg:px-8">
        <FadeIn>
          <h2 className="font-display text-3xl font-semibold tracking-tight lg:text-4xl">
            {t("faqTitle")}
          </h2>
          <p className="text-foreground-muted mt-4">
            {t("faqLede")}{" "}
            <Link className="text-primary underline underline-offset-4" href="/contact">
              {t("talkToUs")}
            </Link>
          </p>
        </FadeIn>
        <FadeIn className="lg:col-span-2" delay={0.1}>
          <Accordion collapsible type="single">
            {faqs.map((faq) => (
              <AccordionItem key={faq.question} value={faq.question}>
                <AccordionTrigger className="text-start text-base font-medium">
                  {faq.question}
                </AccordionTrigger>
                <AccordionContent className="text-foreground-muted leading-relaxed">
                  {faq.answer}
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </FadeIn>
      </div>
    </section>
  );
};
