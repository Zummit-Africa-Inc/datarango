"use client";

import { useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import React, { useState } from "react";

import { Button, OtpInput, resolveSignInReturn, TUNNEL_HEADERS } from "@datarango/ui";

import { AuthCard } from "@/components/auth/auth-card";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8080";

const Page = () => {
  const t = useTranslations("auth");
  const searchParams = useSearchParams();
  const challenge = searchParams.get("challenge");
  const returnTo = searchParams.get("returnTo") ?? "/dashboard";

  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!challenge || (code.length !== 6 && code.length < 8)) return;
    setSubmitting(true);
    setError(null);

    // Second factor: completes the sign-in the password step held. Accepts a TOTP
    // code or a recovery code; on success the SSO session cookie is set.
    const res = await fetch(`${API_URL}/auth/mfa/verify-login`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json", ...TUNNEL_HEADERS },
      body: JSON.stringify({ challengeToken: challenge, code }),
    }).catch(() => null);
    setSubmitting(false);

    if (!res?.ok) {
      const problem = res ? await res.json().catch(() => null) : null;
      setError(problem?.title ?? t("mfa.badCode"));
      return;
    }

    window.location.assign(
      resolveSignInReturn(returnTo, { apiUrl: API_URL, fallback: "/dashboard" }),
    );
  };

  if (!challenge) {
    return (
      <AuthCard cell="mfa" title={t("mfa.title")} subtitle={t("mfa.expired")}>
        <Button className="w-full" variant="outline" asChild>
          <a href="/signin">{t("backToSignIn")}</a>
        </Button>
      </AuthCard>
    );
  }

  return (
    <AuthCard cell="mfa" title={t("mfa.title")} subtitle={t("mfa.subtitle")}>
      <form className="space-y-4" onSubmit={handleSubmit}>
        <OtpInput length={6} onChange={setCode} value={code} />
        {error && <p className="text-error text-sm">{error}</p>}
        <Button className="w-full" disabled={submitting} type="submit">
          {submitting ? t("mfa.verifying") : t("mfa.submit")}
        </Button>
      </form>
    </AuthCard>
  );
};

export default Page;
