"use client";

import { useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useRef, useState } from "react";

import { CheckoutReturn, type CheckoutReturnState } from "@datarango/ui";

import { useConfirmOrgCoursePurchase, type PurchaseResult } from "@/hooks/course-purchases";
import { useConfirmOrgTokenPurchase } from "@/hooks/wallet";
import { useConfirmCardChange, useConfirmInvoicePayment } from "@/hooks/billing";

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
      <ReturnFor />
    </Suspense>
  );
}

/** Token packs (`dr-tp-…`) go to the org wallet; anything else is a course purchase. */
const ReturnFor = () => {
  const params = useSearchParams();
  const reference = params.get("reference") ?? params.get("trxref");
  if (reference?.startsWith("dr-inv-") || reference?.startsWith("dr-card-")) {
    return <BillingReturn reference={reference} />;
  }
  return reference?.startsWith("dr-tp-") ? (
    <TokenReturn reference={reference} />
  ) : (
    <PaystackReturn />
  );
};

/**
 * Paystack's return for a subscription invoice (`dr-inv-…`) or a card change
 * (`dr-card-…`). Both save the card renewals are charged to.
 */
const BillingReturn = ({ reference }: { reference: string }) => {
  const t = useTranslations("console.billingReturn");
  const invoice = reference.startsWith("dr-inv-");
  const confirmInvoice = useConfirmInvoicePayment();
  const confirmCard = useConfirmCardChange();
  const [state, setState] = useState<CheckoutReturnState>("checking");
  const [message, setMessage] = useState<string | null>(null);
  const checks = useRef(0);

  const check = useCallback(() => {
    checks.current += 1;
    const settle = (s: string, m: string | null) => {
      setMessage(m);
      setState(s === "paid" || s === "saved" ? "done" : s === "failed" ? "declined" : "processing");
    };
    const fail = (e: Error) => {
      setMessage(e.message);
      setState("status" in e && e.status === 404 ? "unknown" : "processing");
    };
    if (invoice) {
      confirmInvoice.mutate(
        { reference },
        { onSuccess: (r) => settle(r.state, r.message), onError: fail },
      );
    } else {
      confirmCard.mutate(
        { reference },
        { onSuccess: (r) => settle(r.state, r.message), onError: fail },
      );
    }
  }, [reference, invoice]);

  useEffect(check, [check]);
  useEffect(() => {
    if (state !== "processing" || checks.current >= AUTO_CHECKS) return;
    const timer = setTimeout(check, 3000);
    return () => clearTimeout(timer);
  }, [state, check]);

  return (
    <CheckoutReturn
      state={state}
      doneTitle={invoice ? t("invoiceDoneTitle") : t("cardDoneTitle")}
      doneBody={invoice ? t("invoiceDoneBody") : t("cardDoneBody")}
      message={state === "declined" || state === "processing" ? message : null}
      primary={{ href: "/billing", label: t("toBilling") }}
      onRetry={check}
      retrying={confirmInvoice.isPending || confirmCard.isPending}
    />
  );
};

/** Paystack's return for a token pack bought for the organization. */
const TokenReturn = ({ reference }: { reference: string }) => {
  const t = useTranslations("console.wallet.paystackReturn");
  const confirm = useConfirmOrgTokenPurchase();
  const [state, setState] = useState<CheckoutReturnState>("checking");
  const [message, setMessage] = useState<string | null>(null);
  const [tokens, setTokens] = useState<number | null>(null);
  const checks = useRef(0);

  const check = useCallback(() => {
    checks.current += 1;
    confirm.mutate(
      { reference },
      {
        onSuccess: ({ purchase }) => {
          setTokens(purchase.tokens);
          setMessage(purchase.failureMessage);
          setState(
            purchase.status === "paid"
              ? "done"
              : purchase.status === "declined" || purchase.status === "refunded"
                ? "declined"
                : "processing",
          );
        },
        onError: (e) => {
          setMessage(e.message);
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
      doneTitle={tokens ? t("doneTitle", { count: tokens }) : t("doneTitleBare")}
      doneBody={t("doneBody")}
      message={state === "declined" || state === "processing" ? message : null}
      primary={{ href: "/wallet", label: t("toWallet") }}
      onRetry={check}
      retrying={confirm.isPending}
    />
  );
};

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
              : status === "declined" || status === "refunded"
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
