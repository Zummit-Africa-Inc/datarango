"use client";

import { useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { useEffect, useState } from "react";

import { Button } from "@datarango/ui";

import { AuthCard } from "@/components/auth/auth-card";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8080";

type State = "verifying" | "success" | "error";

const Page = () => {
  const t = useTranslations("auth");
  const token = useSearchParams().get("token");
  const [state, setState] = useState<State>("verifying");

  useEffect(() => {
    if (!token) {
      setState("error");
      return;
    }

    fetch(`${API_URL}/auth/verify-email`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token }),
    })
      .then((res) => setState(res.ok ? "success" : "error"))
      .catch(() => setState("error"));
  }, [token]);

  return (
    <AuthCard
      cell="verify-email"
      title={t(`verify.${state}.title`)}
      subtitle={t(`verify.${state}.subtitle`)}
    >
      {state === "verifying" && (
        <p className="text-muted-foreground text-sm">{t("verify.verifying.short")}</p>
      )}
      {state === "success" && (
        <Button className="w-full" asChild>
          <Link href="/dashboard">{t("verify.toDashboard")}</Link>
        </Button>
      )}
      {state === "error" && (
        <Button className="w-full" variant="outline" asChild>
          <Link href="/signin">{t("backToSignIn")}</Link>
        </Button>
      )}
    </AuthCard>
  );
};

export default Page;
