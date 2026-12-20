"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";

import { Button, ConfirmDestructive } from "@datarango/ui";

import { useSignOutOtherDevices } from "@/hooks/account";

/** "Log out of all devices", keeping the one you're on. Held to confirm. */
export const SessionsSection = () => {
  const t = useTranslations("settings");
  const signOut = useSignOutOtherDevices();
  const [confirming, setConfirming] = useState(false);

  return (
    <section className="border-border bg-card rounded-xs border p-6">
      <div className="flex items-center justify-between gap-4">
        <div className="space-y-1">
          <h2 className="font-display text-foreground text-lg">{t("sessions.title")}</h2>
          <p className="text-muted-foreground text-sm">{t("sessions.body")}</p>
        </div>
        <Button variant="outline" onClick={() => setConfirming(true)}>
          {t("sessions.submit")}
        </Button>
      </div>

      <ConfirmDestructive
        open={confirming}
        onOpenChange={setConfirming}
        title={t("sessions.confirmTitle")}
        description={t("sessions.confirmBody")}
        confirmLabel={t("sessions.holdToSubmit")}
        pending={signOut.isPending}
        onConfirm={() => signOut.mutate(undefined, { onSuccess: () => setConfirming(false) })}
      />
    </section>
  );
};
