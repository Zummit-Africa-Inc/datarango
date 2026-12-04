"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useRef, useState } from "react";

import { CheckoutReturn, type CheckoutReturnState } from "@datarango/ui";

import { useConfirmCoursePurchase, type PurchaseResult } from "@/hooks/creators";

/** Re-checks a still-processing payment this many times, a few seconds apart. */
const AUTO_CHECKS = 4;

/**
 * Where Paystack sends a learner after paying (`callback_url`). Paystack adds
 * `?reference=` (and `trxref`); the server verifies it with Paystack before
 * anything is granted, so a hand-typed address can't unlock a course.
 */
export default function PaystackReturnPage() {
  return (
    <Suspense fallback={<CheckoutReturn state="checking" {...COPY} primary={COURSES} />}>
      <PaystackReturn />
    </Suspense>
  );
}

const COPY = {
  doneTitle: "You're in",
  doneBody: "Payment received and the course is yours. A receipt is on its way to your email.",
};
const COURSES = { href: "/dashboard/courses", label: "My courses" };

const PaystackReturn = () => {
  const params = useSearchParams();
  const reference = params.get("reference") ?? params.get("trxref");
  const confirm = useConfirmCoursePurchase();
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

  // Paystack's webhook usually settles it within seconds of the redirect.
  useEffect(() => {
    if (state !== "processing" || checks.current >= AUTO_CHECKS) return;
    const timer = setTimeout(check, 3000);
    return () => clearTimeout(timer);
  }, [state, check]);

  const courseId = result?.purchase.courseId;
  return (
    <CheckoutReturn
      state={state}
      {...COPY}
      message={state === "declined" ? result?.purchase.failureMessage : error}
      primary={
        courseId
          ? {
              href: `/dashboard/courses/${courseId}`,
              label: state === "done" ? "Start learning" : "Back to the course",
            }
          : COURSES
      }
      secondary={state === "done" ? COURSES : undefined}
      onRetry={check}
      retrying={confirm.isPending}
    />
  );
};
