"use client";

import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";

import { Button, OtpInput, TUNNEL_HEADERS } from "@datarango/ui";

import { AuthCard } from "@/components/auth/auth-card";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8080";
const CODE_LENGTH = 6;

export interface PendingSignUp {
  email: string;
  /** Names this sign-up; the emailed code only works together with it. */
  signUpToken: string;
  resendInSeconds: number;
}

interface Props {
  pending: PendingSignUp;
  /** Confirmed: the account exists and the accounts session is signed in. */
  onConfirmed: () => void;
  onRestart: () => void;
}

/**
 * Second step of signing up: the code from the email. The page can't say
 * whether the address already has an account, so it points to the email,
 * which does.
 */
export const ConfirmSignUp = ({ pending, onConfirmed, onRestart }: Props) => {
  const t = useTranslations("auth");
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [resent, setResent] = useState(false);
  const [wait, setWait] = useState(pending.resendInSeconds);
  const tried = useRef("");

  useEffect(() => {
    if (wait <= 0) return;
    const timer = setTimeout(() => setWait((s) => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);

  const post = async (path: string, body: object) => {
    setBusy(true);
    setError(null);
    const res = await fetch(`${API_URL}/auth/register/${path}`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json", ...TUNNEL_HEADERS },
      body: JSON.stringify({ signUpToken: pending.signUpToken, ...body }),
    }).catch(() => null);
    const data = await res?.json().catch(() => null);
    if (!res?.ok) {
      setError(data?.title ?? t("genericError"));
      setBusy(false);
      return null;
    }
    return data ?? {};
  };

  const confirm = async (value: string) => {
    tried.current = value;
    // Left busy on success: the page is on its way elsewhere.
    if (await post("confirm", { code: value })) onConfirmed();
  };

  const change = (value: string) => {
    const digits = value.replace(/\D/g, "").slice(0, CODE_LENGTH);
    setCode(digits);
    // Go on without a click, but not again for a code that was just refused.
    if (digits.length === CODE_LENGTH && digits !== tried.current && !busy) void confirm(digits);
  };

  const resend = async () => {
    const sent = await post("resend", {});
    if (!sent) return;
    setBusy(false);
    setCode("");
    tried.current = "";
    setResent(true);
    setWait(sent.resendInSeconds ?? 30);
  };

  return (
    <AuthCard
      title={t("confirmSignUp.title")}
      subtitle={t("confirmSignUp.subtitle", { email: pending.email })}
    >
      <form
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          if (code.length === CODE_LENGTH && !busy) void confirm(code);
        }}
      >
        <fieldset>
          <legend className="sr-only">{t("confirmSignUp.code")}</legend>
          <OtpInput disabled={busy} length={CODE_LENGTH} onChange={change} value={code} />
        </fieldset>
        {error && (
          <p role="alert" className="text-danger text-center text-sm">
            {error}
          </p>
        )}
        <Button className="w-full" disabled={busy || code.length < CODE_LENGTH} type="submit">
          {busy ? t("confirmSignUp.submitting") : t("confirmSignUp.submit")}
        </Button>
      </form>
      <p className="text-muted-foreground mt-4 text-center text-sm">{t("confirmSignUp.hint")}</p>
      <p aria-live="polite" className="sr-only">
        {resent ? t("confirmSignUp.resent") : ""}
      </p>
      <div className="mt-2 flex justify-center gap-2">
        <Button
          disabled={busy || wait > 0}
          onClick={() => void resend()}
          size="sm"
          type="button"
          variant="ghost"
        >
          {wait > 0 ? t("confirmSignUp.resendIn", { seconds: wait }) : t("confirmSignUp.resend")}
        </Button>
        <Button disabled={busy} onClick={onRestart} size="sm" type="button" variant="ghost">
          {t("confirmSignUp.restart")}
        </Button>
      </div>
    </AuthCard>
  );
};
