"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";

import { Button } from "@datarango/ui";
import { useUser } from "@datarango/auth";
import { getApi } from "@datarango/api";

export const EmailStatus = () => {
  const t = useTranslations("settings");
  const user = useUser();
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);

  if (!user) return null;

  const resend = async () => {
    setBusy(true);
    await getApi()
      .post("/auth/verify-email/resend")
      .catch(() => undefined);
    setSent(true);
    setBusy(false);
  };

  return (
    <section className="border-hairline bg-card rounded-xs border p-6">
      <div className="flex items-center justify-between gap-4">
        <div className="space-y-1">
          <h2 className="font-heading text-ink text-lg">{t("profile.email")}</h2>
          <p className="text-muted-foreground text-sm">{user.email}</p>
        </div>
        {user.emailVerified ? (
          <span className="text-sm text-emerald-600">{t("email.verified")}</span>
        ) : sent ? (
          <span className="text-muted-foreground text-sm">{t("email.sent")}</span>
        ) : (
          <Button variant="outline" size="sm" onClick={resend} disabled={busy}>
            {busy ? "…" : t("email.resend")}
          </Button>
        )}
      </div>
    </section>
  );
};
