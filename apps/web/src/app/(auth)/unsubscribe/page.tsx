"use client";

import { useTranslations } from "next-intl";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";

import { Button, TUNNEL_HEADERS } from "@datarango/ui";

import { AuthCard } from "@/components/auth/auth-card";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8080";

const CATEGORIES = ["general", "grading", "gamification", "discussions", "marketing"] as const;
type Category = (typeof CATEGORIES)[number];

type State =
  | { kind: "working" }
  | { kind: "off"; category: Category }
  | { kind: "on"; category: Category }
  | { kind: "error" };

/**
 * Where an email's unsubscribe link lands: turns off that kind of email for
 * the person the signed link names, without signing in, and offers undo.
 */
const Page = () => {
  const t = useTranslations("unsubscribe");
  const token = useSearchParams().get("t");
  const [state, setState] = useState<State>({ kind: "working" });
  const [busy, setBusy] = useState(false);
  const started = useRef(false);

  const send = useCallback(
    async (action: "unsubscribe" | "resubscribe") => {
      if (!token) {
        setState({ kind: "error" });
        return;
      }
      setBusy(true);
      try {
        const res = await fetch(
          `${API_URL}/platform/notifications/${action}?t=${encodeURIComponent(token)}`,
          { method: "POST", headers: { ...TUNNEL_HEADERS } },
        );
        const body = res.ok ? ((await res.json()) as { category?: string }) : null;
        const category = CATEGORIES.find((c) => c === body?.category);
        setState(
          category
            ? { kind: action === "unsubscribe" ? "off" : "on", category }
            : { kind: "error" },
        );
      } catch {
        setState({ kind: "error" });
      } finally {
        setBusy(false);
      }
    },
    [token],
  );

  useEffect(() => {
    // Once, even under React's double-invoked effects in development.
    if (started.current) return;
    started.current = true;
    void send("unsubscribe");
  }, [send]);

  const what = state.kind === "off" || state.kind === "on" ? t(`category.${state.category}`) : "";

  return (
    <AuthCard
      title={t(`${state.kind}.title`)}
      subtitle={
        state.kind === "off" || state.kind === "on"
          ? t(`${state.kind}.body`, { what })
          : t(`${state.kind}.body`)
      }
    >
      <div className="flex flex-col gap-2">
        {state.kind === "off" && (
          <Button variant="outline" disabled={busy} onClick={() => void send("resubscribe")}>
            {t("undo")}
          </Button>
        )}
        {state.kind === "on" && (
          <Button variant="outline" disabled={busy} onClick={() => void send("unsubscribe")}>
            {t("again")}
          </Button>
        )}
        {state.kind !== "working" && (
          <Button asChild variant={state.kind === "error" ? "default" : "ghost"}>
            <Link href="/dashboard/settings?tab=notifications">{t("manage")}</Link>
          </Button>
        )}
      </div>
    </AuthCard>
  );
};

export default Page;
