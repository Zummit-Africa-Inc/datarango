"use client";

import { useTranslations } from "next-intl";
import { Receipt } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

import { Badge, Button, Skeleton, toast, useFormatMoney } from "@datarango/ui";

import { BillingDetailsForm, billingComplete } from "@/components/billing/billing-details-form";
import { PayoutAccountForm } from "@/components/billing/payout-account-form";
import { PersonalPlan } from "@/components/billing/personal-plan";
import { StudentDiscount } from "@/components/billing/student-discount";
import {
  EMPTY_BILLING,
  useBillingDetails,
  useMyCoursePurchases,
  useSaveBillingDetails,
  type BillingDetails,
  type CoursePurchase,
} from "@/hooks/creators";
import { useCourseTree } from "@/hooks/learning";

/**
 * Settings › Billing: your plan, the student discount, the details checkout starts with, and every course
 * bought with cash, each with a receipt.
 */
export const BillingSettings = () => (
  <div className="space-y-6">
    <PersonalPlan />
    <StudentDiscount />
    <SavedDetails />
    <Purchases />
    <PayoutAccountForm />
  </div>
);

const SavedDetails = () => {
  const t = useTranslations("settings.billing");
  const { data, isLoading } = useBillingDetails();
  const save = useSaveBillingDetails();
  const [details, setDetails] = useState<BillingDetails | null>(null);

  useEffect(() => {
    if (!isLoading && !details) setDetails(data?.details ?? EMPTY_BILLING);
  }, [isLoading, data, details]);

  if (!details) return <Skeleton skeleton="list" />;

  return (
    <form
      className="border-border space-y-4 rounded-xs border p-5"
      onSubmit={(e) => {
        e.preventDefault();
        save.mutate({ details }, { onSuccess: () => toast.success(t("saved")) });
      }}
    >
      <div>
        <h2 className="text-base">{t("detailsTitle")}</h2>
        <p className="text-muted-foreground mt-1 text-sm">{t("detailsBody")}</p>
      </div>
      <BillingDetailsForm value={details} onChange={setDetails} idPrefix="settings-billing" />
      <Button type="submit" disabled={!billingComplete(details) || save.isPending}>
        {save.isPending ? t("saving") : t("save")}
      </Button>
    </form>
  );
};

const Purchases = () => {
  const t = useTranslations("settings.billing");
  const { data, isLoading } = useMyCoursePurchases();
  const purchases = (data?.purchases ?? []).filter((p) => !p.buyerOrgId);

  return (
    <section className="border-border rounded-xs border p-5">
      <h2 className="text-base">{t("purchasesTitle")}</h2>
      {isLoading ? (
        <Skeleton skeleton="table" rows={3} columns={4} />
      ) : purchases.length === 0 ? (
        <p className="text-muted-foreground mt-1 text-sm">{t("noPurchases")}</p>
      ) : (
        <ul className="divide-border mt-3 divide-y">
          {purchases.map((p) => (
            <PurchaseRow key={p.id} purchase={p} />
          ))}
        </ul>
      )}
    </section>
  );
};

export const PurchaseStatus = ({ status }: { status: CoursePurchase["status"] }) => {
  const t = useTranslations("settings.billing.status");
  const variant =
    status === "granted" || status === "paid"
      ? "success"
      : status === "declined"
        ? "destructive"
        : "outline";
  return <Badge variant={variant}>{t(status)}</Badge>;
};

const PurchaseRow = ({ purchase }: { purchase: CoursePurchase }) => {
  const t = useTranslations("settings.billing");
  const formatMoney = useFormatMoney();
  const { data: tree } = useCourseTree(purchase.courseId);

  return (
    <li className="flex flex-wrap items-center gap-3 py-3 text-sm">
      <div className="min-w-0 flex-1">
        <p className="text-foreground truncate font-medium">{tree?.course.title ?? t("aCourse")}</p>
        <p className="text-muted-foreground text-xs">
          {new Date(purchase.createdAt).toLocaleDateString()}
        </p>
      </div>
      <span className="tabular-nums">{formatMoney(purchase.amountMinor, purchase.currency)}</span>
      <PurchaseStatus status={purchase.status} />
      {(purchase.status === "granted" || purchase.status === "paid") && (
        <Button variant="outline" size="sm" asChild>
          <Link href={`/dashboard/receipts/${purchase.id}`}>
            <Receipt className="size-4" />
            {t("receipt")}
          </Link>
        </Button>
      )}
    </li>
  );
};
