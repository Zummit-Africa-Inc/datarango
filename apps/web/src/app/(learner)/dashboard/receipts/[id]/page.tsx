"use client";

import { useTranslations } from "next-intl";
import { ArrowLeft, Printer } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";

import { Button, PageLayout, Skeleton, findCountry, useFormatMoney } from "@datarango/ui";

import { PaymentStatus, PaymentTitle } from "@/components/billing/payments";
import { useBillingDetails } from "@/hooks/creators";
import { usePayments } from "@/hooks/payments";

const BACK = "/dashboard/settings?tab=billing&view=purchases";

/**
 * A receipt for one payment, printable. A course is billed as given at
 * checkout; a plan or tokens, which don't ask, to the saved billing details.
 */
export default function ReceiptPage() {
  const t = useTranslations("receipt");
  const formatMoney = useFormatMoney();
  const id = useParams<{ id: string }>().id;
  const { payments, seller, isLoading, isError, retry } = usePayments();
  const saved = useBillingDetails();
  const payment = payments.find(
    (p) => p.id === id && (p.status === "paid" || p.status === "refunded"),
  );

  const back = (
    <Link
      href={BACK}
      className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1.5 text-sm print:hidden"
    >
      <ArrowLeft className="size-4 rtl:rotate-180" />
      {t("back")}
    </Link>
  );

  if (isLoading || saved.isLoading) {
    return (
      <PageLayout title={t("title")}>
        <Skeleton skeleton="page" />
      </PageLayout>
    );
  }

  if (!payment) {
    return (
      <PageLayout title={t("title")}>
        {back}
        {isError ? (
          <div className="flex flex-wrap items-center gap-3 text-sm" role="alert">
            <p>{t("loadFailed")}</p>
            <Button variant="outline" size="sm" onClick={retry}>
              {t("retry")}
            </Button>
          </div>
        ) : (
          <p className="text-muted-foreground text-sm">{t("notFound")}</p>
        )}
      </PageLayout>
    );
  }

  const b = payment.kind === "course" ? payment.billing : saved.data?.details;
  const money = (minor: number) => formatMoney(minor, payment.currency);
  const date = new Date(payment.at).toLocaleDateString();

  return (
    <PageLayout
      title={t("numbered", { number: payment.receiptNumber })}
      subtitle={date}
      actions={[
        <Button key="print" variant="outline" onClick={() => window.print()}>
          <Printer className="size-4" />
          {t("print")}
        </Button>,
      ]}
    >
      {back}
      <section className="border-border bg-card space-y-6 rounded-lg border p-6">
        <div className="flex flex-wrap items-start justify-between gap-6">
          <div className="space-y-1 text-sm">
            <p className="caption-upper text-muted-foreground">{t("billedTo")}</p>
            {b ? (
              <>
                <p className="text-foreground font-medium">{b.fullName}</p>
                {b.company && <p>{b.company}</p>}
                {b.addressLine && <p>{b.addressLine}</p>}
                {(b.city || b.postalCode) && (
                  <p>{[b.city, b.postalCode].filter(Boolean).join(" ")}</p>
                )}
                <p>{findCountry(b.country)?.name ?? b.country}</p>
                <p className="text-muted-foreground">{b.email}</p>
                {b.taxId && (
                  <p className="text-muted-foreground">{t("taxId", { taxId: b.taxId })}</p>
                )}
              </>
            ) : (
              <p className="text-muted-foreground">{t("noDetails")}</p>
            )}
          </div>
          <div className="space-y-1 text-end text-sm">
            <p className="caption-upper text-muted-foreground">{t("from")}</p>
            <p className="text-foreground font-medium">{seller.name}</p>
            {seller.address && <p>{seller.address}</p>}
            {seller.registrationNumber && (
              <p className="text-muted-foreground">
                {t("registration", { number: seller.registrationNumber })}
              </p>
            )}
            {seller.taxId && (
              <p className="text-muted-foreground">{t("taxId", { taxId: seller.taxId })}</p>
            )}
            <PaymentStatus status={payment.status} />
          </div>
        </div>

        <div className="border-border border-t pt-4 text-sm">
          <div className="flex items-start justify-between gap-4">
            <span className="text-foreground">
              <PaymentTitle payment={payment} />
            </span>
            <span className="tabular-nums">{money(payment.amountMinor - payment.vatMinor)}</span>
          </div>
          {payment.vatMinor > 0 && (
            <div className="text-muted-foreground mt-2 flex items-center justify-between gap-4">
              <span>{t("vat", { percent: payment.vatPercent })}</span>
              <span className="tabular-nums">{money(payment.vatMinor)}</span>
            </div>
          )}
          <div className="border-border mt-4 flex items-center justify-between border-t pt-4 font-semibold">
            <span>{t("total")}</span>
            <span className="tabular-nums">{money(payment.amountMinor)}</span>
          </div>
        </div>
      </section>
    </PageLayout>
  );
}
