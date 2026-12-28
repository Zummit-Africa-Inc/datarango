"use client";

import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";

import { Button, Skeleton, SubTabs, toast } from "@datarango/ui";

import { BillingDetailsForm, billingComplete } from "@/components/billing/billing-details-form";
import { Payments } from "@/components/billing/payments";
import { PayoutAccountForm } from "@/components/billing/payout-account-form";
import { PersonalPlan } from "@/components/billing/personal-plan";
import { StudentDiscount } from "@/components/billing/student-discount";
import {
  EMPTY_BILLING,
  useBillingDetails,
  useSaveBillingDetails,
  type BillingDetails,
} from "@/hooks/creators";

/**
 * Settings › Billing: your plan and the student discount, every payment made
 * with its receipt, the details checkout starts with, and where prizes are paid.
 */
export const BillingSettings = () => {
  const t = useTranslations("settings");
  return (
    <SubTabs
      tabs={[
        {
          value: "plan",
          label: t("plan.title"),
          content: (
            <>
              <PersonalPlan />
              <StudentDiscount />
            </>
          ),
        },
        { value: "purchases", label: t("billing.purchasesTitle"), content: <Payments /> },
        { value: "details", label: t("billing.detailsTitle"), content: <SavedDetails /> },
        { value: "payout", label: t("billing.payout.title"), content: <PayoutAccountForm /> },
      ]}
    />
  );
};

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
