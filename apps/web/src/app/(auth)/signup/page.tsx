"use client";

import { useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import React, { useState } from "react";

import { Button, Input, Label, TUNNEL_HEADERS } from "@datarango/ui";

import { AuthCard, AuthDivider } from "@/components/auth/auth-card";
import { SocialButtons } from "@/components/auth/social-buttons";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8080";

const SignInPrompt = ({ returnTo }: { returnTo: string | null }) => {
  const t = useTranslations("auth");
  return (
    <p className="text-muted-foreground mt-6 text-center text-sm">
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

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitting(true);
    setError(null);

    const form = new FormData(event.currentTarget);
    const email = form.get("email");
    const password = form.get("password");

    const res = await fetch(`${API_URL}/auth/register`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json", ...TUNNEL_HEADERS },
      body: JSON.stringify({ email, displayName: form.get("name"), password }),
    }).catch(() => null);

    if (!res?.ok) {
      const problem = res ? await res.json().catch(() => null) : null;
      setError(problem?.title ?? t("genericError"));
      setSubmitting(false);
      return;
    }

    const login = await fetch(`${API_URL}/auth/login`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json", ...TUNNEL_HEADERS },
      body: JSON.stringify({ email, password }),
    }).catch(() => null);

    if (!login?.ok) {
      window.location.assign(
        returnTo ? `/signin?returnTo=${encodeURIComponent(returnTo)}` : "/signin",
      );
      return;
    }

    // An organization signup finishes by creating the organization.
    const orgName = String(form.get("orgName") ?? "").trim();
    const next = orgName
      ? `/dashboard/create-org?auto=1&name=${encodeURIComponent(orgName)}`
      : (returnTo ?? "/dashboard");
    window.location.assign(`/api/auth/signin?returnTo=${encodeURIComponent(next)}`);
  };

  if (intent === "org") {
    return (
      <AuthCard cell="org" title={t("org.title")} subtitle={t("org.subtitle")}>
        <form className="space-y-4" onSubmit={handleSubmit}>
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
          {error && (
            <p role="alert" className="text-danger text-sm">
              {error}
            </p>
          )}
          <Button className="w-full" disabled={submitting} type="submit">
            {submitting ? t("signup.submitting") : t("org.submit")}
          </Button>
        </form>
        <p className="text-muted-foreground mt-6 text-center text-sm">
          {t("haveAccount")}{" "}
          <Link
            className="link before:bg-band text-foreground"
            href={`/signin?returnTo=${encodeURIComponent("/dashboard/create-org")}`}
          >
            {t("signIn")}
          </Link>
        </p>
        <SignInPrompt returnTo={returnTo} />
      </AuthCard>
    );
  }

  return (
    <AuthCard cell="signup" title={t("signup.title")} subtitle={t("signup.subtitle")}>
      <SocialButtons />
      <AuthDivider />
      <form className="space-y-4" onSubmit={handleSubmit}>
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
            required
            type="password"
          />
        </div>
        {error && <p className="text-danger text-sm">{error}</p>}
        <Button className="w-full" disabled={submitting} type="submit">
          {submitting ? t("signup.submitting") : t("signup.submit")}
        </Button>
      </form>
      <SignInPrompt returnTo={returnTo} />
    </AuthCard>
  );
};

export default Page;
