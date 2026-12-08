"use client";

import { CheckCircle2, Clock, Loader2, XCircle } from "lucide-react";
import Link from "next/link";

import { Button } from "../ui/button";

/** Where a buyer stands after coming back from the provider's payment page. */
export type CheckoutReturnState = "checking" | "done" | "processing" | "declined" | "unknown";

/**
 * The page a payment provider sends the buyer back to. Presentation only:
 * each app confirms the purchase with its own hook and passes the outcome.
 */
export const CheckoutReturn = ({
  state,
  doneTitle,
  doneBody,
  message,
  primary,
  secondary,
  onRetry,
  retrying,
}: {
  state: CheckoutReturnState;
  doneTitle: string;
  doneBody: string;
  /** The provider's reason for a decline, or what went wrong. */
  message?: string | null;
  primary: { href: string; label: string };
  secondary?: { href: string; label: string };
  onRetry?: () => void;
  retrying?: boolean;
}) => {
  const view = {
    checking: {
      icon: <Loader2 className="text-muted-foreground size-10 animate-spin" />,
      title: "Checking your payment…",
      body: "This takes a moment. Please keep this page open.",
    },
    done: {
      icon: <CheckCircle2 className="text-success size-10" />,
      title: doneTitle,
      body: doneBody,
    },
    processing: {
      icon: <Clock className="text-warning size-10" />,
      title: "Your payment is still processing",
      body: "Paystack hasn't confirmed it yet. It usually takes a few seconds; you won't be charged twice.",
    },
    declined: {
      icon: <XCircle className="text-destructive size-10" />,
      title: "The payment didn't go through",
      body: message ?? "Nothing was charged. You can try again.",
    },
    unknown: {
      icon: <XCircle className="text-destructive size-10" />,
      title: "We couldn't find that payment",
      body:
        message ??
        "The link may be incomplete. If you were charged, contact support with your receipt.",
    },
  }[state];

  return (
    <div className="mx-auto flex max-w-md flex-col items-center px-6 py-16 text-center">
      {view.icon}
      <h1 className="font-heading text-ink mt-4 text-2xl">{view.title}</h1>
      <p className="text-muted-foreground mt-2 text-sm">{view.body}</p>
      {state !== "checking" && (
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          {state === "processing" && onRetry ? (
            <Button onClick={onRetry} disabled={retrying}>
              {retrying ? "Checking…" : "Check again"}
            </Button>
          ) : (
            <Button asChild>
              <Link href={primary.href}>{primary.label}</Link>
            </Button>
          )}
          {secondary && (
            <Button variant="outline" asChild>
              <Link href={secondary.href}>{secondary.label}</Link>
            </Button>
          )}
        </div>
      )}
    </div>
  );
};
