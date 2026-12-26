"use client";

import { useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useRef, useState } from "react";

import type { ApiError } from "@datarango/api";
import { CheckoutReturn, type CheckoutReturnState } from "@datarango/ui";

import { useConfirmCoursePurchase } from "@/hooks/creators";
import { useConfirmTokenPurchase } from "@/hooks/economy";
import { useConfirmPersonalInvoice } from "@/hooks/plan";

/** Re-checks a still-processing payment this many times, a few seconds apart. */
const AUTO_CHECKS = 4;

/** The return page's two exits, labelled in the reader's language. */
const useExits = () => {
  const t = useTranslations("paystackReturn");
  return {
    courses: { href: "/dashboard/courses", label: t("myCourses") },
    wallet: { href: "/dashboard/wallet", label: t("wallet") },
  };
};

/**
 * Where Paystack sends a learner after paying (`callback_url`), for a course
 * (`dr-cp-…`), a token pack (`dr-tp-…`) or their plan (`dr-inv-…`). Paystack adds `?reference=` (and
 * `trxref`); the server verifies it with Paystack before anything is granted,
 * so a hand-typed address can't unlock a course or mint tokens.
 */
export default function PaystackReturnPage() {
  const { courses } = useExits();
  return (
    <Suspense
      fallback={<CheckoutReturn state="checking" doneTitle="" doneBody="" primary={courses} />}
    >
      <PaystackReturn />
    </Suspense>
  );
}

const PaystackReturn = () => {
  const params = useSearchParams();
  const reference = params.get("reference") ?? params.get("trxref");
  if (reference?.startsWith("dr-inv-")) return <PlanReturn reference={reference} />;
  return reference?.startsWith("dr-tp-") ? (
    <TokenReturn reference={reference} />
  ) : (
    <CourseReturn reference={reference} />
  );
};

const CourseReturn = ({ reference }: { reference: string | null }) => {
  const confirm = useConfirmCoursePurchase();
  const t = useTranslations("paystackReturn");
  const { courses } = useExits();
  const { state, result, error, check } = useSettle(reference, confirm.mutate, (r) =>
    r.purchase.status === "granted" || r.purchase.status === "paid"
      ? "done"
      : r.purchase.status === "declined" || r.purchase.status === "refunded"
        ? "declined"
        : "processing",
  );
  const courseId = result?.purchase.courseId;

  return (
    <CheckoutReturn
      state={state}
      doneTitle={t("courseTitle")}
      doneBody={t("courseBody")}
      message={state === "declined" ? result?.purchase.failureMessage : error}
      primary={
        courseId
          ? {
              href: `/dashboard/courses/${courseId}`,
              label: state === "done" ? t("startLearning") : t("backToCourse"),
            }
          : courses
      }
      secondary={state === "done" ? courses : undefined}
      onRetry={check}
      retrying={confirm.isPending}
    />
  );
};

/** The first payment of a plan, or a renewal paid by hand. Both keep the card. */
const PlanReturn = ({ reference }: { reference: string }) => {
  const confirm = useConfirmPersonalInvoice();
  const t = useTranslations("paystackReturn");
  const { state, result, error, check } = useSettle(reference, confirm.mutate, (r) =>
    r.state === "paid" ? "done" : r.state === "failed" ? "declined" : "processing",
  );

  return (
    <CheckoutReturn
      state={state}
      doneTitle={t("planTitle")}
      doneBody={t("planBody")}
      message={state === "declined" ? result?.message : error}
      primary={{ href: "/dashboard/settings?tab=billing", label: t("toBilling") }}
      onRetry={check}
      retrying={confirm.isPending}
    />
  );
};

const TokenReturn = ({ reference }: { reference: string }) => {
  const confirm = useConfirmTokenPurchase();
  const t = useTranslations("paystackReturn");
  const { courses, wallet } = useExits();
  const { state, result, error, check } = useSettle(reference, confirm.mutate, (r) =>
    r.purchase.status === "paid"
      ? "done"
      : r.purchase.status === "declined" || r.purchase.status === "refunded"
        ? "declined"
        : "processing",
  );
  const tokens = result?.purchase.tokens;

  return (
    <CheckoutReturn
      state={state}
      doneTitle={tokens ? t("tokensTitle", { count: tokens }) : t("tokensBought")}
      doneBody={t("tokensBody")}
      message={state === "declined" ? result?.purchase.failureMessage : error}
      primary={wallet}
      secondary={state === "done" ? courses : undefined}
      onRetry={check}
      retrying={confirm.isPending}
    />
  );
};

/**
 * Confirms the reference once on arrival, then re-checks a processing payment
 * a few times: Paystack's webhook usually settles it within seconds.
 */
const useSettle = <T,>(
  reference: string | null,
  mutate: (
    variables: { reference: string },
    options: { onSuccess: (r: T) => void; onError: (e: ApiError) => void },
  ) => void,
  stateOf: (result: T) => CheckoutReturnState,
) => {
  const [result, setResult] = useState<T | null>(null);
  const [state, setState] = useState<CheckoutReturnState>(reference ? "checking" : "unknown");
  const [error, setError] = useState<string | null>(null);
  const checks = useRef(0);
  const latest = useRef({ mutate, stateOf });
  latest.current = { mutate, stateOf };

  const check = useCallback(() => {
    if (!reference) return;
    checks.current += 1;
    latest.current.mutate(
      { reference },
      {
        onSuccess: (r) => {
          setResult(r);
          setState(latest.current.stateOf(r));
        },
        onError: (e) => {
          setError(e.message);
          setState(e.status === 404 ? "unknown" : "processing");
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

  return { state, result, error, check };
};
