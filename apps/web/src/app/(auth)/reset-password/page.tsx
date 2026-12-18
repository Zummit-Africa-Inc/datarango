"use client";

import { useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import React, { useState } from "react";

import { Button, Input, Label, TUNNEL_HEADERS } from "@datarango/ui";

import { AuthCard } from "@/components/auth/auth-card";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8080";

const Page = () => {
  const t = useTranslations("auth");
  const token = useSearchParams().get("token");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);

    if (password.length < 8) {
      setError(t("reset.tooShort", { min: 8 }));
      return;
    }
    if (password !== confirm) {
      setError(t("reset.mismatch"));
      return;
    }

    setSubmitting(true);
    const res = await fetch(`${API_URL}/auth/password/reset`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...TUNNEL_HEADERS },
      body: JSON.stringify({ token, newPassword: password }),
    }).catch(() => null);
    setSubmitting(false);

    if (!res?.ok) {
      const problem = res ? await res.json().catch(() => null) : null;
      setError(problem?.title ?? t("reset.expired"));
      return;
    }

    setDone(true);
  };

  if (!token) {
    return (
      <AuthCard cell="reset" title={t("reset.invalidTitle")} subtitle={t("reset.invalidSubtitle")}>
        <Button className="w-full" variant="outline" asChild>
          <Link href="/forgot-password">{t("reset.requestNew")}</Link>
        </Button>
      </AuthCard>
    );
  }

  if (done) {
    return (
      <AuthCard cell="reset" title={t("reset.doneTitle")} subtitle={t("reset.doneSubtitle")}>
        <Button className="w-full" asChild>
          <Link href="/signin">{t("backToSignIn")}</Link>
        </Button>
      </AuthCard>
    );
  }

  return (
    <AuthCard cell="reset" title={t("reset.title")} subtitle={t("reset.subtitle")}>
      <form className="space-y-4" onSubmit={handleSubmit}>
        <div className="space-y-1.5">
          <Label htmlFor="password">{t("reset.newPassword")}</Label>
          <Input
            autoComplete="new-password"
            id="password"
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="confirm-password">{t("reset.confirmPassword")}</Label>
          <Input
            autoComplete="new-password"
            id="confirm-password"
            type="password"
            required
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
          />
        </div>
        {error && <p className="text-error text-sm">{error}</p>}
        <Button className="w-full" disabled={submitting} type="submit">
          {submitting ? t("reset.submitting") : t("reset.submit")}
        </Button>
      </form>
    </AuthCard>
  );
};

export default Page;
