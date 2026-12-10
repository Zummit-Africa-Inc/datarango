"use client";

import { useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useRef, useState } from "react";

import { CheckoutReturn, type CheckoutReturnState } from "@datarango/ui";

import { useConfirmOrgCoursePurchase, type PurchaseResult } from "@/hooks/course-purchases";

const AUTO_CHECKS = 4;

/**
 * Where Paystack sends an org admin after buying a course for the
 * organization. The server verifies the reference with Paystack before the
 * organization gets the course.
 */
export default function OrgPaystackReturnPage() {
  const { copy, assign } = useCopy();
  return (
    <Suspense fallback={<CheckoutReturn state="checking" {...copy} primary={assign} />}>
      <PaystackReturn />
    </Suspense>
  );
}

const useCopy = () => {
  const t = useTranslations("console.paystackReturn");
  return {
    t,
    copy: { doneTitle: t("doneTitle"), doneBody: t("doneBody") },
    assign: { href: "/assignments/new", label: t("assign") },
  };
};

const PaystackReturn = () => {
  const { t, copy, assign } = useCopy();
  const params = useSearchParams();
  const reference = params.get("reference") ?? params.get("trxref");
  const confirm = useConfirmOrgCoursePurchase();
  const [result, setResult] = useState<PurchaseResult | null>(null);
  const [state, setState] = useState<CheckoutReturnState>(reference ? "checking" : "unknown");
  const [error, setError] = useState<string | null>(null);
  const checks = useRef(0);

  const check = useCallback(() => {
    if (!reference) return;
    checks.current += 1;
    confirm.mutate(
      { reference },
      {
        onSuccess: (r) => {
          setResult(r);
          const status = r.purchase.status;
          setState(
            status === "granted" || status === "paid"
              ? "done"
              : status === "declined"
                ? "declined"
                : "processing",
          );
        },
        onError: (e) => {
          setError(e.message);
          setState("status" in e && e.status === 404 ? "unknown" : "processing");
        },
      },
    );
  }, [reference]);

  useEffect(check, [check]);

  useEffect(() => {
    if (state !== "processing" || checks.current >= AUTO_CHECKS) return;
    const timer = setTimeout(check, 3000);
    return () => clearTimeout(timer);
  }, [state, check]);

  return (
    <CheckoutReturn
      state={state}
      {...copy}
      message={state === "declined" ? result?.purchase.failureMessage : error}
      primary={
        state === "done" ? assign : { href: "/assignments/new", label: t("backToAssignments") }
      }
      secondary={state === "done" ? { href: "/billing", label: t("billing") } : undefined}
      onRetry={check}
      retrying={confirm.isPending}
    />
  );
};
