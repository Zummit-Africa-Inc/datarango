"use client";

import { Link2, ShieldCheck } from "lucide-react";
import { useState } from "react";

import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Skeleton,
} from "@datarango/ui";

import { formatRelative } from "@/components/people-ui";
import { useSignOutEverywhere, useStaffMe } from "@/hooks/people";
import { signOut } from "@/lib/sign-out";

/** How you sign in, how long a session lasts, and ending your sessions everywhere. */
export default function SignInSettingsPage() {
  const { data: me, isLoading } = useStaffMe();
  const signOutEverywhere = useSignOutEverywhere();
  const [confirming, setConfirming] = useState(false);

  if (isLoading || !me) return <Skeleton skeleton="table" rows={4} columns={2} />;
  const a = me.account;

  const rows: [string, React.ReactNode][] = [
    [
      "Sign-in",
      a.trustaigeLinked ? (
        <span className="flex items-center gap-1.5">
          <Link2 className="size-4" /> Passwordless, with your Trustaige account
        </span>
      ) : (
        "Development sign-in (email only). Production uses Trustaige."
      ),
    ],
    ...(a.trustaigeLinked
      ? ([
          [
            "Second factor",
            <span key="2fa" className="flex items-center gap-1.5">
              <ShieldCheck className="size-4" /> Your Trustaige passkey; there&apos;s no separate
              Datarango code
            </span>,
          ],
        ] as [string, React.ReactNode][])
      : []),
    ["Last sign-in", a.lastSignInAt ? new Date(a.lastSignInAt).toLocaleString() : "Never"],
    [
      "Session length",
      `${me.sessionHours} hours, then you sign in again. Set for everyone in System › Security.`,
    ],
    [
      "Signed out everywhere",
      me.sessionsRevokedAt ? formatRelative(me.sessionsRevokedAt) : "Never",
    ],
  ];

  return (
    <div className="space-y-6">
      <section className="border-border bg-card rounded-xs border p-5">
        <h2 className="text-foreground text-sm font-medium">Sign-in</h2>
        <dl className="divide-border mt-3 divide-y">
          {rows.map(([label, value]) => (
            <div key={label} className="grid gap-1 py-3 text-sm sm:grid-cols-[12rem_1fr]">
              <dt className="text-muted-foreground">{label}</dt>
              <dd className="text-foreground">{value}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="border-border bg-card flex flex-wrap items-center justify-between gap-4 rounded-xs border p-5">
        <div className="max-w-xl">
          <h2 className="text-foreground text-sm font-medium">Sign out everywhere</h2>
          <p className="text-muted-foreground mt-1 text-sm">
            Ends your admin sessions on every device, this one included. Use it if you signed in on
            a computer that isn't yours, or lost a device.
          </p>
        </div>
        <Button variant="outline" onClick={() => setConfirming(true)}>
          Sign out everywhere
        </Button>
      </section>

      {confirming && (
        <Dialog open onOpenChange={(open) => !open && setConfirming(false)}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Sign out everywhere?</DialogTitle>
              <DialogDescription>
                Your other sessions stop within ten minutes. You&apos;ll be signed out here now and
                can sign straight back in with Trustaige.
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button variant="ghost" onClick={() => setConfirming(false)}>
                Cancel
              </Button>
              <Button
                variant="destructive"
                disabled={signOutEverywhere.isPending}
                onClick={() => signOutEverywhere.mutate({}, { onSuccess: () => void signOut() })}
              >
                Sign out everywhere
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
