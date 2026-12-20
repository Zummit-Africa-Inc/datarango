"use client";

import { useState } from "react";

import { Button, ConfirmDestructive } from "@datarango/ui";

import { useSignOutOtherDevices } from "@/hooks/account";

/** "Log out of all devices", keeping the one you're on. */
export const SessionsSection = () => {
  const signOut = useSignOutOtherDevices();
  const [confirming, setConfirming] = useState(false);

  return (
    <section className="border-border bg-card rounded-xs border p-6">
      <div className="flex items-center justify-between gap-4">
        <div className="space-y-1">
          <h2 className="font-display text-foreground text-lg">Sign out of other devices</h2>
          <p className="text-muted-foreground text-sm">
            Ends your sessions in every other browser and device. You stay signed in here.
          </p>
        </div>
        <Button variant="outline" onClick={() => setConfirming(true)}>
          Sign out others
        </Button>
      </div>

      <ConfirmDestructive
        open={confirming}
        onOpenChange={setConfirming}
        title="Sign out of other devices?"
        description="Every other browser and device will need to sign in again, within about 10 minutes. Use this if you signed in somewhere you no longer trust."
        confirmLabel="Hold to sign out others"
        pending={signOut.isPending}
        onConfirm={() => signOut.mutate(undefined, { onSuccess: () => setConfirming(false) })}
      />
    </section>
  );
};
