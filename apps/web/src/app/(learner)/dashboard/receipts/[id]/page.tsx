"use client";

import { useTranslations } from "next-intl";
import { ArrowLeft, Printer } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";

import { Button, PageLayout, Skeleton, findCountry, useFormatMoney } from "@datarango/ui";

import { PurchaseStatus } from "@/components/billing/billing-settings";
import { useMyCoursePurchases } from "@/hooks/creators";
import { useCourseTree } from "@/hooks/learning";

const BACK = "/dashboard/settings?tab=billing";

/** A receipt for one course bought with cash: printable, and billed as given at checkout. */
export default function ReceiptPage() {
  const t = useTranslations("receipt");
  const formatMoney = useFormatMoney();
  const id = useParams<{ id: string }>().id;
  const { data, isLoading } = useMyCoursePurchases();
  const purchase = data?.purchases.find((p) => p.id === id);
  const { data: tree } = useCourseTree(purchase?.courseId ?? "");

  const back = (
    <Link
      href={BACK}
      className="text-muted-foreground hover:text-ink inline-flex items-center gap-1.5 text-sm print:hidden"
    >
      <ArrowLeft className="size-4 rtl:rotate-180" />
      {t("back")}
    </Link>
  );

  if (isLoading) {
    return (
      <PageLayout title={t("title")}>
        <Skeleton skeleton="page" />
      </PageLayout>
    );
  }

  if (!purchase) {
    return (
      <PageLayout title={t("title")}>
        {back}
        <p className="text-muted-foreground text-sm">{t("notFound")}</p>
      </PageLayout>
    );
  }

  const b = purchase.billing;
  const total = formatMoney(purchase.amountMinor, purchase.currency);
  const date = new Date(purchase.completedAt ?? purchase.createdAt).toLocaleDateString();

  return (
    <PageLayout
      title={t("numbered", { number: purchase.receiptNumber ?? purchase.id.slice(0, 8) })}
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
                <p className="text-ink font-medium">{b.fullName}</p>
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
            <p className="text-ink font-medium">Datarango</p>
            <PurchaseStatus status={purchase.status} />
          </div>
        </div>

        <div className="border-border border-t pt-4 text-sm">
          <div className="flex items-start justify-between gap-4">
            <span className="text-ink">{tree?.course.title ?? t("course")}</span>
            <span className="tabular-nums">{total}</span>
          </div>
          <div className="border-border mt-4 flex items-center justify-between border-t pt-4 font-semibold">
            <span>{t("total")}</span>
            <span className="tabular-nums">{total}</span>
          </div>
        </div>
      </section>
    </PageLayout>
  );
}
