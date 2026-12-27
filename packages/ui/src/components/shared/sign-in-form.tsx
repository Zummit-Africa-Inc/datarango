"use client";

import { TUNNEL_HEADERS } from "../../lib/tunnel";

import { useTranslations } from "next-intl";
import React, { useEffect, useState, type ReactNode } from "react";
import { ArrowLeft, Building2 } from "lucide-react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";

import { AuthHeading, type AuthHeadingProps } from "./auth-layout";
import { OtpInput } from "./otp-input";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Label } from "../ui/label";

/**
 * What accounts and the auth BFF can send back as `?error=`. Rendering the
 * raw slug tells somebody locked out of work nothing, and these differ in
 * what you'd do next: retrying helps an expired flow, never a domain mismatch.
 */
export const SIGN_IN_ERROR_CODES = [
  "sso_email_required",
  "sso_unavailable",
  "sso_idp_unreachable",
  "sso_state_missing",
  "sso_idp_denied",
  "sso_state_mismatch",
  "sso_expired",
  "sso_token_exchange_failed",
  "sso_token_invalid",
  "sso_no_email",
  "sso_domain_mismatch",
  "org_suspended",
  // The account is for another app, or the address for another kind of account.
  "creator_account",
  "creators_only",
  "email_reserved",
  "creator_invited",
  // From the app's own /api/auth/callback.
  "missing_flow_state",
  "invalid_flow_state",
  "state_mismatch",
  "token_exchange_failed",
  // From social sign-in; accounts sends it as `identity.external_email_unverified`.
  "external_email_unverified",
] as const;

const isSignInErrorCode = (code: string): code is (typeof SIGN_IN_ERROR_CODES)[number] =>
  (SIGN_IN_ERROR_CODES as readonly string[]).includes(code);

/** Enough of an address to be worth asking about, not a validity check. */
const looksLikeEmail = (value: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());

/**
 * Where to go once the accounts session exists.
 *
 * - A resume of the issuer's own `/connect/authorize` (how accounts sends
 *   people here) is followed as is: it finishes the OIDC flow for this app.
 * - A same-site path starts this app's flow with that path as the destination.
 * - Anything else is ignored. Following any absolute `returnTo` would make the
 *   page an open redirect.
 */
export const resolveSignInReturn = (
  returnTo: string | null,
  { apiUrl, fallback }: { apiUrl: string; fallback: string },
): string => {
  const start = (path: string) => `/api/auth/signin?returnTo=${encodeURIComponent(path)}`;
  if (!returnTo) return start(fallback);

  if (/^https?:\/\//i.test(returnTo)) {
    try {
      const url = new URL(returnTo);
      const issuer = new URL(apiUrl);
      const authorize = `${issuer.pathname.replace(/\/$/, "")}/connect/authorize`;
      return url.origin === issuer.origin && url.pathname === authorize
        ? returnTo
        : start(fallback);
    } catch {
      return start(fallback);
    }
  }

  const sameSite =
    returnTo.startsWith("/") && !returnTo.startsWith("//") && !returnTo.startsWith("/\\");
  return start(sameSite ? returnTo : fallback);
};

type Step = "email" | "password" | "mfa";

export interface SignInFormProps {
  /** Gateway / issuer origin (`NEXT_PUBLIC_API_URL`). */
  apiUrl: string;
  /** Destination inside this app when no `returnTo` is given. */
  fallbackReturnTo: string;
  heading: AuthHeadingProps;
  /**
   * Ask for the email first and offer the organisation's single sign-on before
   * a password (console). Otherwise the email and password share one step and
   * SSO is offered alongside when the domain federates.
   */
  emailFirst?: boolean;
  /** Offer org single sign-on when the email's domain has it (default true). */
  sso?: boolean;
  /** Social buttons or anything else above the form (learner). */
  social?: ReactNode;
  /** "Forgot password?" target; absolute for apps without their own reset flow. */
  forgotPasswordHref?: string;
  /** Under the form, e.g. "New to Datarango? Create account". */
  footer?: ReactNode;
  /** Email field label and placeholder (default "Email", "you@example.com"). */
  emailLabel?: string;
  emailPlaceholder?: string;
}

/**
 * The sign-in form every app uses, configured per audience: password sign-in
 * against accounts (`/auth/login`), the two-factor step inline, and org single
 * sign-on. Success sets the accounts session cookie, then hands over to this
 * app's PKCE flow (see `resolveSignInReturn`). Access is decided by the
 * server, not by which page someone used.
 */
export const SignInForm = ({
  apiUrl,
  fallbackReturnTo,
  heading,
  emailFirst = false,
  sso = true,
  social,
  forgotPasswordHref,
  footer,
  emailLabel,
  emailPlaceholder,
}: SignInFormProps) => {
  const t = useTranslations("signIn");
  const searchParams = useSearchParams();
  const returnTo = searchParams.get("returnTo");
  const errorParam = searchParams.get("error");

  const [step, setStep] = useState<Step>(emailFirst ? "email" : "password");
  const [email, setEmail] = useState("");
  const [ssoOrg, setSsoOrg] = useState<string | null>(null);
  const [challenge, setChallenge] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [useRecovery, setUseRecovery] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!errorParam) return;
    // Accounts' own codes arrive namespaced (`identity.…`); the keys are not.
    const code = errorParam.replace(/^identity\./, "");
    setError(isSignInErrorCode(code) ? t(`errors.${code}`) : t("errors.unknown"));
  }, [errorParam, t]);

  const discover = async (address: string, signal?: AbortSignal): Promise<string | null> => {
    // Answers a domain question only (has an org claimed this domain and
    // enabled SSO?), never whether an account exists. A failed lookup just
    // means no SSO offer: it must never block password sign-in.
    const res = await fetch(
      `${apiUrl}/auth/sso/discover?email=${encodeURIComponent(address.trim())}`,
      { signal, headers: TUNNEL_HEADERS },
    ).catch(() => null);
    const data = res?.ok ? await res.json().catch(() => null) : null;
    return data?.ssoAvailable ? (data.organization ?? t("yourOrganization")) : null;
  };

  // Combined step: offer SSO as the address is typed (debounced).
  useEffect(() => {
    if (!sso || emailFirst || !looksLikeEmail(email)) {
      if (!emailFirst) setSsoOrg(null);
      return;
    }
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setSsoOrg(await discover(email, controller.signal));
    }, 400);
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [email, sso, emailFirst]);

  const finish = () =>
    window.location.assign(resolveSignInReturn(returnTo, { apiUrl, fallback: fallbackReturnTo }));

  const ssoHref = `${apiUrl}/auth/sso/start?email=${encodeURIComponent(email.trim())}&returnTo=${encodeURIComponent(returnTo ?? fallbackReturnTo)}`;

  const problemTitle = async (res: Response | null, fallback: string) => {
    const problem = res ? await res.json().catch(() => null) : null;
    return (problem?.title as string | undefined) ?? fallback;
  };

  const submitEmail = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setBusy(true);
    const org = sso ? await discover(email) : null;
    setBusy(false);
    setSsoOrg(org);
    if (!org) setStep("password");
  };

  const submitPassword = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setBusy(true);
    const form = new FormData(event.currentTarget);
    const res = await fetch(`${apiUrl}/auth/login`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json", ...TUNNEL_HEADERS },
      body: JSON.stringify({ email: email.trim(), password: form.get("password") }),
    }).catch(() => null);

    if (!res?.ok) {
      setError(await problemTitle(res, res ? t("errors.generic") : t("errors.unreachable")));
      setBusy(false);
      return;
    }

    const data = await res.json().catch(() => null);
    if (data?.mfaRequired && data?.challengeToken) {
      setChallenge(data.challengeToken as string);
      setStep("mfa");
      setBusy(false);
      return;
    }
    finish();
  };

  const submitCode = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const value = code.trim();
    if (!challenge || (useRecovery ? value.length < 8 : value.length !== 6)) return;
    setError(null);
    setBusy(true);
    const res = await fetch(`${apiUrl}/auth/mfa/verify-login`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json", ...TUNNEL_HEADERS },
      body: JSON.stringify({ challengeToken: challenge, code: value }),
    }).catch(() => null);

    if (!res?.ok) {
      setError(await problemTitle(res, t("errors.badCode")));
      setBusy(false);
      return;
    }
    finish();
  };

  const errorLine = error && (
    <p className="text-danger text-sm" role="alert">
      {error}
    </p>
  );

  const emailField = (
    <div className="space-y-1.5">
      <Label htmlFor="email">{emailLabel ?? t("email")}</Label>
      <Input
        autoComplete="email"
        autoFocus
        id="email"
        name="email"
        onChange={(e) => setEmail(e.target.value)}
        placeholder={emailPlaceholder ?? t("emailPlaceholder")}
        required
        type="email"
        value={email}
      />
    </div>
  );

  const ssoOffer = ssoOrg && (
    <div className="border-border bg-background-subtle rounded-lg border p-3">
      <p className="text-muted-foreground flex items-center gap-1.5 text-xs">
        <Building2 className="size-3.5 shrink-0" />
        {t("ssoUses", { org: ssoOrg })}
      </p>
      <Button asChild className="mt-2 w-full" variant={emailFirst ? "primary" : "secondary"}>
        <a href={ssoHref}>{t("ssoContinue", { org: ssoOrg })}</a>
      </Button>
    </div>
  );

  const back = (to: Step, label: string) => (
    <button
      className="text-muted-foreground hover:text-foreground mb-6 inline-flex items-center gap-1.5 text-sm"
      onClick={() => {
        setError(null);
        setCode("");
        setStep(to);
      }}
      type="button"
    >
      <ArrowLeft className="size-4 rtl:rotate-180" />
      {label}
    </button>
  );

  if (step === "mfa") {
    return (
      <div>
        {back("password", t("back"))}
        <AuthHeading
          title={t("mfa.title")}
          subtitle={useRecovery ? t("mfa.recoveryBody") : t("mfa.appBody")}
        />
        <form className="space-y-4" onSubmit={submitCode}>
          {useRecovery ? (
            <div className="space-y-1.5">
              <Label htmlFor="recovery">{t("mfa.recoveryLabel")}</Label>
              <Input
                autoComplete="one-time-code"
                autoFocus
                id="recovery"
                onChange={(e) => setCode(e.target.value)}
                value={code}
              />
            </div>
          ) : (
            <OtpInput length={6} onChange={setCode} value={code} />
          )}
          {errorLine}
          <Button className="w-full" disabled={busy} type="submit">
            {busy ? t("mfa.verifying") : t("mfa.verify")}
          </Button>
          <button
            className="text-muted-foreground hover:text-foreground w-full text-center text-sm"
            onClick={() => {
              setCode("");
              setUseRecovery((v) => !v);
            }}
            type="button"
          >
            {useRecovery ? t("mfa.useApp") : t("mfa.useRecovery")}
          </button>
        </form>
      </div>
    );
  }

  if (step === "email") {
    return (
      <div>
        <AuthHeading {...heading} />
        <form className="space-y-4" onSubmit={submitEmail}>
          {emailField}
          {ssoOffer ? (
            <>
              {ssoOffer}
              <button
                className="text-muted-foreground hover:text-foreground w-full text-center text-sm"
                onClick={() => setStep("password")}
                type="button"
              >
                {t("passwordInstead")}
              </button>
            </>
          ) : (
            <Button className="w-full" disabled={busy || !looksLikeEmail(email)} type="submit">
              {busy ? t("checking") : t("continue")}
            </Button>
          )}
          {errorLine}
        </form>
        {footer && <div className="text-muted-foreground mt-5 text-center text-sm">{footer}</div>}
      </div>
    );
  }

  return (
    <div>
      {emailFirst && back("email", t("differentEmail"))}
      <AuthHeading {...heading} />
      {social && (
        <>
          {social}
          <div className="before:bg-border relative my-4 flex items-center justify-center before:absolute before:top-1/2 before:left-0 before:h-px before:w-full">
            <span className="bg-background text-muted-foreground relative px-3 text-xs">
              {t("or")}
            </span>
          </div>
        </>
      )}
      <form className="space-y-4" onSubmit={submitPassword}>
        {emailFirst ? (
          <p className="border-border rounded-lg border px-3 py-2 text-sm">{email}</p>
        ) : (
          emailField
        )}
        {!emailFirst && ssoOffer}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <Label htmlFor="password">{t("password")}</Label>
            {forgotPasswordHref && (
              <Link
                className="text-muted-foreground hover:text-foreground text-sm"
                href={forgotPasswordHref}
              >
                {t("forgotPassword")}
              </Link>
            )}
          </div>
          <Input
            autoComplete="current-password"
            autoFocus={emailFirst}
            id="password"
            name="password"
            required
            type="password"
          />
        </div>
        {errorLine}
        <Button className="w-full" disabled={busy} type="submit">
          {busy ? t("signingIn") : t("submit")}
        </Button>
      </form>
      {footer && <div className="text-muted-foreground mt-5 text-center text-sm">{footer}</div>}
    </div>
  );
};
