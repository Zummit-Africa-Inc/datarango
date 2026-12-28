"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { Users } from "lucide-react";

import { Button, formatInvoiceNumber, useFormatMoney } from "@datarango/ui";

import { useFormatDate, useFormatBeforeVat } from "@/components/console-ui";
import { usePayInvoice, type Plan, type SeatLedger } from "@/hooks/billing";
import { useSalesUrl } from "@/hooks/sales-url";

const strong = (chunks: React.ReactNode) => <strong className="text-foreground">{chunks}</strong>;

const useSalesLink = () => {
  const href = useSalesUrl();
  const SalesLink = (chunks: React.ReactNode) => (
    <a
      className="text-foreground underline underline-offset-2"
      href={href}
      rel="noreferrer"
      target="_blank"
    >
      {chunks}
    </a>
  );
  return SalesLink;
};

/**
 * What a plan billed by member costs: everyone on one invoice at renewal, and
 * somebody added before then charged at once for the days left. There is no
 * number of seats to set; people are added and removed under Members.
 */
export const MemberBilling = ({ seats, canManage }: { seats: SeatLedger; canManage: boolean }) => {
  const t = useTranslations("console.billing.people");
  const formatDate = useFormatDate();
  const formatMoney = useFormatMoney();
  const beforeVat = useFormatBeforeVat();
  const pay = usePayInvoice();
  const link = useSalesLink();
  const people = seats.members ?? seats.consumed;
  const { minSeats: min = 0, maxSeats: max, nextMemberMinor, awaiting } = seats;
  const full = max != null && people >= max;

  return (
    <section className="border-border bg-card rounded-xs border p-5">
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <Users className="text-muted-foreground size-4" strokeWidth={1.5} />
        <h2 className="text-foreground text-sm font-medium">{t("title")}</h2>
        <span className="text-muted-foreground text-xs">{t("count", { count: people })}</span>
      </div>

      <div className="text-muted-foreground space-y-2 text-sm">
        <p>
          {t.rich("renewal", {
            date: formatDate(seats.renewsOn),
            amount: beforeVat(seats.renewalAmountMinor, seats.currency, seats.vatPercent),
            strong,
          })}{" "}
          {people < min && t("minimum", { min })}
        </p>
        <p>
          {full
            ? t.rich("full", { max: max ?? 0, link })
            : seats.available === 0 && nextMemberMinor
              ? t.rich("adding", {
                  amount: beforeVat(nextMemberMinor, seats.currency, seats.vatPercent),
                  strong,
                })
              : null}
        </p>
      </div>

      {awaiting && (
        <div className="border-warning/40 bg-warning-soft mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xs border px-4 py-3 text-sm">
          <p className="text-foreground">
            {t("waiting", {
              count: awaiting.seats,
              invoice: formatInvoiceNumber(awaiting.number),
            })}
          </p>
          {canManage && (
            <Button
              disabled={pay.isPending}
              onClick={() => pay.mutate({ invoiceId: awaiting.invoiceId })}
              size="sm"
            >
              {t("pay", { amount: formatMoney(awaiting.totalMinor, awaiting.currency) })}
            </Button>
          )}
        </div>
      )}

      <Button asChild className="mt-4" size="sm" variant="outline">
        <Link href="/members">{t("manage")}</Link>
      </Button>
    </section>
  );
};

/** In the plan picker: what the plan costs for the people already enrolled. */
export const MemberPrice = ({ plan, members }: { plan: Plan; members: number }) => {
  const t = useTranslations("console.billing.people");
  const formatMoney = useFormatMoney();
  const link = useSalesLink();
  const min = plan.minSeats ?? 1;

  if (plan.maxSeats != null && members > plan.maxSeats) {
    return (
      <p className="text-danger text-xs">
        {t.rich("tooMany", { count: members, max: plan.maxSeats, link })}
      </p>
    );
  }

  const billed = Math.max(members, min);
  return (
    <div className="space-y-1 text-sm">
      <p className="text-foreground">
        {t.rich("forPeople", {
          count: billed,
          amount: formatMoney(plan.unitAmountMinor * billed, plan.currency),
          strong,
        })}
      </p>
      <p className="text-muted-foreground text-xs">{t("minimumNote", { min })}</p>
    </div>
  );
};
