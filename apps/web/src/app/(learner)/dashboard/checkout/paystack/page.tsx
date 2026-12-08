"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useRef, useState } from "react";

import type { ApiError } from "@datarango/api";
import { CheckoutReturn, type CheckoutReturnState } from "@datarango/ui";

import { useConfirmCoursePurchase } from "@/hooks/creators";
import { useConfirmTokenPurchase } from "@/hooks/economy";

/** Re-checks a still-processing payment this many times, a few seconds apart. */
const AUTO_CHECKS = 4;

const COURSES = { href: "/dashboard/courses", label: "My courses" };
const WALLET = { href: "/dashboard/wallet", label: "Wallet" };

/**
 * Where Paystack sends a learner after paying (`callback_url`), for a course
 * (`dr-cp-…`) or a token pack (`dr-tp-…`). Paystack adds `?reference=` (and
 * `trxref`); the server verifies it with Paystack before anything is granted,
 * so a hand-typed address can't unlock a course or mint tokens.
 */
export default function PaystackReturnPage() {
  return (
    <Suspense
      fallback={<CheckoutReturn state="checking" doneTitle="" doneBody="" primary={COURSES} />}
    >
      <PaystackReturn />
    </Suspense>
  );
}

const PaystackReturn = () => {
  const params = useSearchParams();
  const reference = params.get("reference") ?? params.get("trxref");
  return reference?.startsWith("dr-tp-") ? (
    <TokenReturn reference={reference} />
  ) : (
    <CourseReturn reference={reference} />
  );
};

const CourseReturn = ({ reference }: { reference: string | null }) => {
  const confirm = useConfirmCoursePurchase();
  const { state, result, error, check } = useSettle(reference, confirm.mutate, (r) =>
    r.purchase.status === "granted" || r.purchase.status === "paid"
      ? "done"
      : r.purchase.status === "declined"
        ? "declined"
        : "processing",
  );
  const courseId = result?.purchase.courseId;

  return (
    <CheckoutReturn
      state={state}
      doneTitle="You're in"
      doneBody="Payment received and the course is yours. A receipt is on its way to your email."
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

const TokenReturn = ({ reference }: { reference: string }) => {
  const confirm = useConfirmTokenPurchase();
  const { state, result, error, check } = useSettle(reference, confirm.mutate, (r) =>
    r.purchase.status === "paid"
      ? "done"
      : r.purchase.status === "declined"
        ? "declined"
        : "processing",
  );
  const tokens = result?.purchase.tokens;

  return (
    <CheckoutReturn
      state={state}
      doneTitle={tokens ? `${tokens.toLocaleString()} tokens are on their way` : "Tokens bought"}
      doneBody="Payment received. They'll show in your wallet within a few seconds, and a receipt is on its way to your email."
      message={state === "declined" ? result?.purchase.failureMessage : error}
      primary={WALLET}
      secondary={state === "done" ? COURSES : undefined}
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
