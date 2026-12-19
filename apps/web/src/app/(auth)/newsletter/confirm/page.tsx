"use client";

import { useTranslations } from "next-intl";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";

import { Button, TUNNEL_HEADERS } from "@datarango/ui";

import { AuthCard } from "@/components/auth/auth-card";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8080";

type State = "ready" | "done" | "error";

/**
 * Where the newsletter confirmation email lands. Confirming takes a click
 * rather than happening on load: mail scanners open links on their own, and
 * consent has to come from the person.
 */
const Page = () => {
  const t = useTranslations("newsletterConfirm");
  const token = useSearchParams().get("t");
  const [state, setState] = useState<State>(token ? "ready" : "error");
  const [busy, setBusy] = useState(false);

  const confirm = async () => {
    setBusy(true);
    try {
      const res = await fetch(`${API_URL}/platform/newsletter/confirm`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...TUNNEL_HEADERS },
        body: JSON.stringify({ token }),
      });
      setState(res.ok ? "done" : "error");
    } catch {
      setState("error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthCard title={t(`${state}.title`)} subtitle={t(`${state}.body`)}>
      <div className="flex flex-col gap-2">
        {state === "ready" && (
          <Button disabled={busy} onClick={() => void confirm()}>
            {busy ? t("confirming") : t("confirm")}
          </Button>
        )}
        {state !== "ready" && (
          <Button asChild variant={state === "error" ? "default" : "outline"}>
            <Link href="/">{t("home")}</Link>
          </Button>
        )}
      </div>
    </AuthCard>
  );
};

export default Page;
