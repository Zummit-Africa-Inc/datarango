"use client";

import { useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import React, { useState } from "react";

import { Button, Input, Label, TUNNEL_HEADERS } from "@datarango/ui";

import { AuthCard, AuthDivider } from "@/components/auth/auth-card";
import { ConfirmSignUp, type PendingSignUp } from "@/components/auth/confirm-sign-up";
import { SocialButtons } from "@/components/auth/social-buttons";
import { TurnstileField } from "@/components/auth/turnstile-field";
import { LEGAL_VERSION } from "@/content/legal/business";
import { useTurnstile } from "@/hooks/turnstile";
import { TURNSTILE_FAILED } from "@/lib/turnstile";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8080";

const SignInPrompt = ({ returnTo }: { returnTo: string | null }) => {
  const t = useTranslations("auth");
  return (
    <p className="text-muted-foreground mt-4 text-center text-sm">
      {t("haveAccount")}{" "}
      <Link
        className="link before:bg-band text-foreground"
        href={returnTo ? `/signin?returnTo=${encodeURIComponent(returnTo)}` : "/signin"}
      >
        {t("signIn")}
      </Link>
    </p>
  );
};

/**
 * The sign-up agreement: terms, privacy policy and the age rule (13+, with a
 * parent's or guardian's permission under 18), or, for an organization, the
 * authority to agree for it. Required by the browser; the version agreed to is
 * sent with the account.
 */
const ConsentCheckbox = ({ org = false }: { org?: boolean }) => {
  const t = useTranslations("auth.consent");
  const link = (href: string) => (chunks: React.ReactNode) => (
    <Link
      className="text-foreground underline underline-offset-4"
      href={href}
      rel="noopener noreferrer"
      target="_blank"
    >
      {chunks}
    </Link>
  );
  return (
    <div className="flex items-start gap-2.5">
      <input
        className="accent-primary mt-0.5 size-4 shrink-0"
        id="accept-terms"
        name="acceptTerms"
        required
        type="checkbox"
      />
      <label className="text-muted-foreground text-sm leading-snug" htmlFor="accept-terms">
        {t.rich(org ? "org" : "personal", {
          terms: link("/terms-of-use"),
          privacy: link("/privacy-policy"),
        })}
      </label>
    </div>
  );
};

const Page = () => {
  const t = useTranslations("auth");
  const searchParams = useSearchParams();
  const intent = searchParams.get("intent");
  // Signing up from an invitation goes back to it (it hands staff roles on to the console).
  const invite = searchParams.get("invite");
  const returnTo = invite ? `/invite/${encodeURIComponent(invite)}` : null;
  // A staff invitation's link carries the address it was sent to.
  const invitedEmail = searchParams.get("email") ?? undefined;
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const turnstile = useTurnstile("signup");
  // Set once the form is in: the code step, and where to go after it.
  const [pending, setPending] = useState<(PendingSignUp & { next: string }) | null>(null);

  /** Picks up the accounts session in this app. */
  const enter = (next: string) =>
    window.location.assign(`/api/auth/signin?returnTo=${encodeURIComponent(next)}`);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitting(true);
    setError(null);

    const form = new FormData(event.currentTarget);
    if (!form.get("acceptTerms")) {
      setError(t("consent.required"));
      setSubmitting(false);
      return;
    }
    const email = form.get("email");
    const password = form.get("password");

    const res = await fetch("/api/guarded/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email,
        displayName: form.get("name"),
        password,
        acceptedTerms: LEGAL_VERSION,
        turnstileToken: turnstile.token,
      }),
    }).catch(() => null);

    if (!res?.ok) {
      const problem = res ? await res.json().catch(() => null) : null;
      setError(
        problem?.type === TURNSTILE_FAILED
          ? t("turnstile.failed")
          : (problem?.title ?? t("genericError")),
      );
      turnstile.reset();
      setSubmitting(false);
      return;
    }

    // An organization signup goes on to describing the organization.
    const orgName = String(form.get("orgName") ?? "").trim();
    const next = orgName
      ? `/dashboard/create-org?name=${encodeURIComponent(orgName)}`
      : (returnTo ?? "/dashboard");

    const started = await res.json().catch(() => null);
    if (started?.signUpToken) {
      setSubmitting(false);
      setPending({
        email: String(email).trim(),
        signUpToken: started.signUpToken,
        resendInSeconds: started.resendInSeconds ?? 30,
        next,
      });
      return;
    }

    // A backend from before the code step makes the account at once. Remove
    // when every environment answers /auth/register with a signUpToken.
    const login = await fetch(`${API_URL}/auth/login`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json", ...TUNNEL_HEADERS },
      body: JSON.stringify({ email, password }),
    }).catch(() => null);
    if (login?.ok) enter(next);
    else {
      window.location.assign(
        returnTo ? `/signin?returnTo=${encodeURIComponent(returnTo)}` : "/signin",
      );
    }
  };

  if (pending) {
    return (
      <ConfirmSignUp
        onConfirmed={() => enter(pending.next)}
        onRestart={() => {
          setPending(null);
          turnstile.reset();
        }}
        pending={pending}
      />
    );
  }

  if (intent === "org") {
    return (
      <AuthCard cell="org" title={t("org.title")} subtitle={t("org.subtitle")}>
        <form className="space-y-3" onSubmit={handleSubmit}>
          <div className="space-y-1.5">
            <Label htmlFor="org-name">{t("org.name")}</Label>
            <Input
              id="org-name"
              name="orgName"
              placeholder={t("org.namePlaceholder")}
              required
              maxLength={120}
              type="text"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="name">{t("fullName")}</Label>
            <Input
              autoComplete="name"
              id="name"
              name="name"
              placeholder={t("fullNamePlaceholder")}
              required
              type="text"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="email">{t("org.workEmail")}</Label>
            <Input
              autoComplete="email"
              id="email"
              name="email"
              placeholder={t("org.workEmailPlaceholder")}
              required
              type="email"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="password">{t("password")}</Label>
            <Input
              autoComplete="new-password"
              id="password"
              name="password"
              required
              minLength={8}
              type="password"
            />
          </div>
          <ConsentCheckbox org />
          <TurnstileField turnstile={turnstile} />
          {error && (
            <p role="alert" className="text-danger text-sm">
              {error}
            </p>
          )}
          <Button className="w-full" disabled={submitting || !turnstile.ready} type="submit">
            {submitting ? t("signup.submitting") : t("org.submit")}
          </Button>
        </form>
        <p className="text-muted-foreground mt-4 text-center text-sm">
          {t("haveAccount")}{" "}
          <Link
            className="link before:bg-band text-foreground"
            href={`/signin?returnTo=${encodeURIComponent("/dashboard/create-org")}`}
          >
            {t("signIn")}
          </Link>
        </p>
      </AuthCard>
    );
  }

  return (
    <AuthCard cell="signup" title={t("signup.title")} subtitle={t("signup.subtitle")}>
      <SocialButtons />
      <AuthDivider />
      <form className="space-y-3" onSubmit={handleSubmit}>
        <div className="space-y-1.5">
          <Label htmlFor="name">{t("fullName")}</Label>
          <Input
            autoComplete="name"
            id="name"
            name="name"
            placeholder={t("fullNamePlaceholder")}
            required
            type="text"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="email">{t("email")}</Label>
          <Input
            autoComplete="email"
            defaultValue={invitedEmail}
            id="email"
            name="email"
            placeholder={t("emailPlaceholder")}
            required
            type="email"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="password">{t("password")}</Label>
          <Input
            autoComplete="new-password"
            id="password"
            name="password"
            minLength={8}
            required
            type="password"
          />
        </div>
        <ConsentCheckbox />
        <TurnstileField turnstile={turnstile} />
        {error && (
          <p role="alert" className="text-danger text-sm">
            {error}
          </p>
        )}
        <Button className="w-full" disabled={submitting || !turnstile.ready} type="submit">
          {submitting ? t("signup.submitting") : t("signup.submit")}
        </Button>
      </form>
      <SignInPrompt returnTo={returnTo} />
    </AuthCard>
  );
};

export default Page;
