"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";

import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@datarango/ui";

import { useSignOutOtherDevices } from "@/hooks/account";

/** "Log out of all devices", keeping the one you're on. */
export const SessionsSection = () => {
  const t = useTranslations("settings");
  const signOut = useSignOutOtherDevices();
  const [confirming, setConfirming] = useState(false);

  return (
    <section className="border-hairline bg-card rounded-xs border p-6">
      <div className="flex items-center justify-between gap-4">
        <div className="space-y-1">
          <h2 className="font-heading text-ink text-lg">{t("sessions.title")}</h2>
          <p className="text-muted-foreground text-sm">{t("sessions.body")}</p>
        </div>
        <Button variant="outline" onClick={() => setConfirming(true)}>
          {t("sessions.submit")}
        </Button>
      </div>

      {confirming && (
        <Dialog open onOpenChange={(open) => !open && setConfirming(false)}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>{t("sessions.confirmTitle")}</DialogTitle>
              <DialogDescription>{t("sessions.confirmBody")}</DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button variant="ghost" onClick={() => setConfirming(false)}>
                {t("cancel")}
              </Button>
              <Button
                variant="destructive"
                disabled={signOut.isPending}
                onClick={() => signOut.mutate(undefined, { onSuccess: () => setConfirming(false) })}
              >
                {signOut.isPending ? t("sessions.submitting") : t("sessions.submit")}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </section>
  );
};
