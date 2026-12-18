"use client";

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
  const signOut = useSignOutOtherDevices();
  const [confirming, setConfirming] = useState(false);

  return (
    <section className="border-hairline bg-card rounded-xs border p-6">
      <div className="flex items-center justify-between gap-4">
        <div className="space-y-1">
          <h2 className="font-heading text-ink text-lg">Sign out of other devices</h2>
          <p className="text-muted-foreground text-sm">
            Ends your sessions in every other browser and device. You stay signed in here.
          </p>
        </div>
        <Button variant="outline" onClick={() => setConfirming(true)}>
          Sign out others
        </Button>
      </div>

      {confirming && (
        <Dialog open onOpenChange={(open) => !open && setConfirming(false)}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>Sign out of other devices?</DialogTitle>
              <DialogDescription>
                Every other browser and device will need to sign in again, within about 10 minutes.
                Use this if you signed in somewhere you no longer trust.
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button variant="ghost" onClick={() => setConfirming(false)}>
                Cancel
              </Button>
              <Button
                variant="destructive"
                disabled={signOut.isPending}
                onClick={() => signOut.mutate(undefined, { onSuccess: () => setConfirming(false) })}
              >
                {signOut.isPending ? "Signing out…" : "Sign out others"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </section>
  );
};
