"use client";

import { useTranslations } from "next-intl";
import Link from "next/link";
import React, { useState } from "react";

import { Button, Input, Label } from "@datarango/ui";

import { AuthCard } from "@/components/auth/auth-card";
import { TurnstileField } from "@/components/auth/turnstile-field";
import { useTurnstile } from "@/hooks/turnstile";
import { TURNSTILE_FAILED } from "@/lib/turnstile";

const Page = () => {
  const t = useTranslations("auth");
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const turnstile = useTurnstile("forgot-password");

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    const email = new FormData(event.currentTarget).get("email");
    // Always 202 — the response never reveals whether the address is registered.
    const res = await fetch("/api/guarded/forgot-password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, turnstileToken: turnstile.token }),
    }).catch(() => null);
    const problem = res && !res.ok ? await res.json().catch(() => null) : null;
    if (problem?.type === TURNSTILE_FAILED) {
      setError(t("turnstile.failed"));
      turnstile.reset();
      setSubmitting(false);
      return;
    }
    setSent(true);
    setSubmitting(false);
  };

  if (sent) {
    return (
      <AuthCard cell="reset" title={t("forgot.sentTitle")} subtitle={t("forgot.sentSubtitle")}>
        <Button className="w-full" variant="outline" asChild>
          <Link href="/signin">{t("backToSignIn")}</Link>
        </Button>
      </AuthCard>
    );
  }

  return (
    <AuthCard cell="reset" title={t("forgot.title")} subtitle={t("forgot.subtitle")}>
      <form className="space-y-4" onSubmit={handleSubmit}>
        <div className="space-y-1.5">
          <Label htmlFor="email">{t("email")}</Label>
          <Input
            autoComplete="email"
            id="email"
            name="email"
            placeholder={t("emailPlaceholder")}
            required
            type="email"
          />
        </div>
        <TurnstileField turnstile={turnstile} />
        {error && (
          <p role="alert" className="text-danger text-sm">
            {error}
          </p>
        )}
        <Button className="w-full" disabled={submitting || !turnstile.ready} type="submit">
          {submitting ? t("forgot.sending") : t("forgot.submit")}
        </Button>
      </form>
      <p className="text-muted-foreground mt-6 text-center text-sm">
        {t("forgot.remembered")}{" "}
        <Link className="link before:bg-band text-foreground" href="/signin">
          {t("backToSignIn")}
        </Link>
      </p>
    </AuthCard>
  );
};

export default Page;
