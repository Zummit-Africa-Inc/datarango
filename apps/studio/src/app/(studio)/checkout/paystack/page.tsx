"use client";

import { useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useRef, useState } from "react";

import { CheckoutReturn, type CheckoutReturnState } from "@datarango/ui";

import { useConfirmTokenPurchase } from "@datarango/course-builder/hooks/economy";

const AUTO_CHECKS = 4;

/** Where Paystack sends a creator after buying tokens in the studio. */
export default function StudioPaystackReturnPage() {
  const t = useTranslations("studio.wallet.paystackReturn");
  return (
    <Suspense
      fallback={
        <CheckoutReturn
          state="checking"
          doneTitle={t("doneTitleBare")}
          doneBody={t("doneBody")}
          primary={{ href: "/wallet", label: t("toWallet") }}
        />
      }
    >
      <PaystackReturn />
    </Suspense>
  );
}

const PaystackReturn = () => {
  const t = useTranslations("studio.wallet.paystackReturn");
  const params = useSearchParams();
  const reference = params.get("reference") ?? params.get("trxref");
  const confirm = useConfirmTokenPurchase();
  const [state, setState] = useState<CheckoutReturnState>(reference ? "checking" : "unknown");
  const [message, setMessage] = useState<string | null>(null);
  const [tokens, setTokens] = useState<number | null>(null);
  const checks = useRef(0);

  const check = useCallback(() => {
    if (!reference) return;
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
