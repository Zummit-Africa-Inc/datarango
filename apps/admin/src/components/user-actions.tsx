"use client";

import { useState } from "react";

import { useStaffPermission } from "@datarango/auth";
import { Button, Checkbox, Input, Label, RadioGroup, RadioGroupItem } from "@datarango/ui";

import { Field } from "@/components/form";
import { formatDate } from "@/components/people-ui";
import { ReasonDialog } from "@/components/reason-dialog";
import {
  useCancelUserDeletion,
  useRequestUserDeletion,
  useUserAction,
  type PlatformUser,
  type UserAction,
} from "@/hooks/people";
import { useEndPersonPlan, usePersonBilling } from "@/hooks/person-billing";

type Open = UserAction | "erase";

const COPY: Record<
  UserAction,
  {
    button: string;
    title: (name: string) => string;
    body: string;
    confirm: string;
    destructive?: boolean;
  }
> = {
  suspend: {
    button: "Suspend",
    title: (n) => `Suspend ${n}?`,
    body: "They are signed out and can't sign in until the suspension ends. Their courses, progress and memberships are kept.",
    confirm: "Hold to suspend",
    destructive: true,
  },
  ban: {
    button: "Ban",
    title: (n) => `Ban ${n}?`,
    body: "They are signed out and can't sign in again unless staff restore the account. Everything they have is kept.",
    confirm: "Hold to ban",
    destructive: true,
  },
  close: {
    button: "Delete account",
    title: (n) => `Delete ${n}'s account?`,
    body: "They are signed out and can't sign in. Nothing is erased, so you can restore the account later.",
    confirm: "Hold to delete account",
    destructive: true,
  },
  restore: {
    button: "Restore account",
    title: (n) => `Restore ${n}'s account?`,
    body: "They can sign in again, with everything they had. A plan that has ended stays ended.",
    confirm: "Restore account",
  },
  sign_out: {
    button: "Sign out everywhere",
    title: (n) => `Sign ${n} out everywhere?`,
    body: "Every device is signed out. They can sign in again straight away.",
    confirm: "Hold to sign out",
    destructive: true,
  },
  password_reset: {
    button: "Send password reset",
    title: (n) => `Email ${n} a password reset?`,
    body: "The link goes to their own email address and works for one hour.",
    confirm: "Send email",
  },
  verify_email: {
    button: "Resend verification email",
    title: (n) => `Email ${n} a new verification link?`,
    body: "The link goes to their own email address and works for 24 hours.",
    confirm: "Send email",
  },
  reset_two_factor: {
    button: "Turn off two-factor",
    title: (n) => `Turn off two-factor for ${n}?`,
    body: "Only when they have lost their device and you have checked who they are. They are signed out everywhere and told by email.",
    confirm: "Hold to turn off two-factor",
    destructive: true,
  },
};

/** The banner for an account that is out of use, or about to be erased. */
export const UserHoldNotice = ({ user }: { user: PlatformUser }) => {
  const canDelete = useStaffPermission("users:accounts:delete");
  const cancelDeletion = useCancelUserDeletion();
  const latest = user.history?.find((h) => ["suspend", "ban", "close"].includes(h.action));

  return (
    <>
      {user.deactivatedAt && !user.deletedAt && (
        <div className="border-danger/40 bg-danger-soft rounded-xs border px-4 py-3 text-sm">
          <p className="text-foreground font-medium">
            {user.hold === "banned"
              ? "Banned"
              : user.hold === "closed"
                ? "Account deleted, and can be restored"
                : user.suspendedUntil
                  ? `Suspended until ${formatDate(user.suspendedUntil)}`
                  : "Suspended until staff restore it"}
          </p>
          <p className="text-muted-foreground mt-1">
            Since {formatDate(user.deactivatedAt)}
            {latest?.actorName ? ` by ${latest.actorName}` : ""}
            {latest?.reason ? `: ${latest.reason}` : "."}
          </p>
        </div>
      )}
      {user.deletionScheduledFor && (
        <div className="border-warning/40 bg-warning-soft flex flex-wrap items-center justify-between gap-3 rounded-xs border px-4 py-3 text-sm">
          <p className="text-foreground">
            Their data will be erased for good on {formatDate(user.deletionScheduledFor)}.
          </p>
          {canDelete && (
            <Button
              size="sm"
              variant="outline"
              disabled={cancelDeletion.isPending}
              onClick={() => cancelDeletion.mutate({ userId: user.userId })}
            >
              Keep the account
            </Button>
          )}
        </div>
      )}
    </>
  );
};

/**
 * What staff can do to this account, limited to what they are allowed and what
 * applies: `access` shuts them out or lets them back in, `help` gets them
 * signed in again.
 */
export const UserActions = ({ user, part }: { user: PlatformUser; part: "access" | "help" }) => {
  const canManage = useStaffPermission("users:accounts:manage");
  const canDelete = useStaffPermission("users:accounts:delete");
  const [open, setOpen] = useState<Open | null>(null);

  if (user.deletedAt || (!canManage && !canDelete)) return null;
  const active = !user.deactivatedAt;

  const access: Open[] = [];
  if (active && canManage) access.push("suspend", "ban");
  if (!active && (user.hold === "closed" ? canDelete : canManage)) access.push("restore");
  if (!active && canManage && user.hold !== "banned" && user.hold !== "closed") access.push("ban");
  if (canDelete && user.hold !== "closed") access.push("close");

  const help: UserAction[] = [];
  if (active && canManage) {
    help.push("password_reset");
    if (!user.emailVerified) help.push("verify_email");
    help.push("sign_out");
    if (user.mfaEnabled) help.push("reset_two_factor");
  }

  const canErase = canDelete && !user.deletionScheduledFor;
  if (part === "help" ? help.length === 0 : access.length === 0 && !canErase) return null;

  return (
    <section className="border-border bg-card space-y-4 rounded-xs border p-5">
      {part === "access" && (
        <div>
          <h2 className="text-foreground mb-2 text-sm font-medium">Access</h2>
          <div className="flex flex-wrap gap-2">
            {access.map((a) => (
              <Button
                key={a}
                size="sm"
                variant={a === "restore" ? "default" : "outline"}
                onClick={() => setOpen(a)}
              >
                {COPY[a as UserAction].button}
              </Button>
            ))}
            {canErase && (
              <Button size="sm" variant="outline" onClick={() => setOpen("erase")}>
                Erase for good
              </Button>
            )}
          </div>
        </div>
      )}
      {part === "help" && (
        <div>
          <h2 className="text-foreground mb-2 text-sm font-medium">Help signing in</h2>
          <div className="flex flex-wrap gap-2">
            {help.map((a) => (
              <Button key={a} size="sm" variant="outline" onClick={() => setOpen(a)}>
                {COPY[a].button}
              </Button>
            ))}
          </div>
        </div>
      )}
      {open === "erase" ? (
        <EraseDialog user={user} onClose={() => setOpen(null)} />
      ) : (
        open && <ActionDialog key={open} user={user} action={open} onClose={() => setOpen(null)} />
      )}
    </section>
  );
};

/** The local date `offsetDays` from today, as a date input wants it. */
const isoDay = (offsetDays: number) => {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

const ActionDialog = ({
  user,
  action,
  onClose,
}: {
  user: PlatformUser;
  action: UserAction;
  onClose: () => void;
}) => {
  const copy = COPY[action];
  const run = useUserAction();
  const endPlan = useEndPersonPlan();
  const canSeeBilling = useStaffPermission("billing:people:view");
  const canEndPlan = useStaffPermission("billing:people:manage");
  const shutsOut = action === "suspend" || action === "ban" || action === "close";
  const { data: billing } = usePersonBilling(user.userId, shutsOut && canSeeBilling);
  const renews = !!billing?.subscription && !billing.subscription.cancelAtPeriodEnd;
  const [until, setUntil] = useState("");
  const [stopPlan, setStopPlan] = useState(action !== "suspend");
  const validUntil = !until || (until >= isoDay(1) && until <= isoDay(365));

  const confirm = (reason: string) =>
    run.mutate(
      {
        userId: user.userId,
        action,
        reason,
        until:
          action === "suspend" && until ? new Date(`${until}T00:00:00`).toISOString() : undefined,
      },
      {
        onSuccess: () => {
          if (shutsOut && renews && canEndPlan && stopPlan) {
            endPlan.mutate({ userId: user.userId, now: false, reason });
          }
          onClose();
        },
      },
    );

  return (
    <ReasonDialog
      title={copy.title(user.displayName)}
      description={copy.body}
      confirmLabel={copy.confirm}
      destructive={copy.destructive}
      disabled={!validUntil}
      pending={run.isPending}
      onConfirm={confirm}
      onClose={onClose}
    >
      {action === "suspend" && (
        <Field
          label="Ends on"
          htmlFor="suspend-until"
          hint={
            validUntil
              ? "Optional. Leave it empty to suspend them until staff restore the account."
              : "Pick a day within the next year."
          }
        >
          <Input
            id="suspend-until"
            type="date"
            min={isoDay(1)}
            max={isoDay(365)}
            value={until}
            onChange={(e) => setUntil(e.target.value)}
          />
        </Field>
      )}
      {shutsOut && renews && (
        <div className="border-border rounded-xs border p-3 text-sm">
          {canEndPlan ? (
            <Label
              htmlFor="stop-plan"
              className="flex cursor-pointer items-start gap-2 font-normal"
            >
              <Checkbox
                id="stop-plan"
                className="mt-0.5"
                checked={stopPlan}
                onCheckedChange={(v) => setStopPlan(v === true)}
              />
              <span>
                <span className="text-foreground block">Stop their plan from renewing</span>
                <span className="text-muted-foreground block text-xs">
                  Otherwise their card is still charged on{" "}
                  {formatDate(billing.subscription?.currentPeriodEnd)}. To refund them, use the
                  Billing tab.
                </span>
              </span>
            </Label>
          ) : (
            <p className="text-muted-foreground">
              Their plan renews on {formatDate(billing.subscription?.currentPeriodEnd)} and their
              card will still be charged. Someone with billing:people:manage can stop it.
            </p>
          )}
        </div>
      )}
    </ReasonDialog>
  );
};

const EraseDialog = ({ user, onClose }: { user: PlatformUser; onClose: () => void }) => {
  const request = useRequestUserDeletion();
  const [when, setWhen] = useState<"grace" | "now">("grace");

  return (
    <ReasonDialog
      title={`Erase ${user.displayName}'s data for good?`}
      description="For a data erasure request. Their identity, plan and saved cards are removed; payment records are kept without their name. To be able to undo it, delete the account instead."
      confirmLabel={when === "now" ? "Hold to erase now" : "Hold to schedule erasure"}
      destructive
      pending={request.isPending}
      onConfirm={(reason) =>
        request.mutate(
          { userId: user.userId, reason, immediate: when === "now" },
          { onSuccess: onClose },
        )
      }
      onClose={onClose}
    >
      <RadioGroup
        value={when}
        onValueChange={(v) => setWhen(v as "grace" | "now")}
        className="grid gap-2"
        aria-label="When to erase"
      >
        {(
          [
            ["grace", "After the grace period", "You or they can still cancel until then."],
            ["now", "Now", "Runs within minutes and can't be undone."],
          ] as const
        ).map(([value, label, hint]) => (
          <Label
            key={value}
            htmlFor={`erase-${value}`}
            className="border-border flex cursor-pointer items-start gap-2 rounded-xs border p-3 font-normal"
          >
            <RadioGroupItem id={`erase-${value}`} value={value} className="mt-0.5" />
            <span>
              <span className="text-foreground block">{label}</span>
              <span className="text-muted-foreground block text-xs">{hint}</span>
            </span>
          </Label>
        ))}
      </RadioGroup>
    </ReasonDialog>
  );
};

const HISTORY_LABEL: Record<string, string> = {
  suspend: "Suspended",
  ban: "Banned",
  close: "Account deleted",
  restore: "Restored",
  sign_out: "Signed out everywhere",
  password_reset: "Password reset sent",
  verify_email: "Verification email sent",
  reset_two_factor: "Two-factor turned off",
  suspension_ended: "Suspension ended",
};

/** What staff did to the account, and why. */
export const UserHistory = ({ user }: { user: PlatformUser }) => (
  <section className="border-border bg-card rounded-xs border p-5">
    <h2 className="text-foreground mb-2 text-sm font-medium">History</h2>
    {user.history?.length ? (
      <ul className="divide-border divide-y text-sm">
        {user.history.map((h) => (
          <li key={`${h.at}-${h.action}`} className="py-2">
            <p className="text-foreground">{HISTORY_LABEL[h.action] ?? h.action}</p>
            <p className="text-muted-foreground text-xs">
              {new Date(h.at).toLocaleString()}
              {h.actorId ? ` by ${h.actorName ?? "a former staff member"}` : ""}
              {h.reason ? `. ${h.reason}` : ""}
            </p>
          </li>
        ))}
      </ul>
    ) : (
      <p className="text-muted-foreground text-sm">Staff haven&apos;t changed this account.</p>
    )}
  </section>
);
