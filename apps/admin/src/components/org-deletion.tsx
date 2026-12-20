"use client";

import { useState } from "react";

import { ConfirmDestructive, Label, RadioGroup, RadioGroupItem, Textarea } from "@datarango/ui";

import { Field } from "@/components/form";
import { useRequestOrgDeletion, type PlatformOrg } from "@/hooks/operations";

const REASON_MIN = 3;
const REASON_MAX = 500;

type When = "grace" | "immediate";

/**
 * The grace option's hint, from the grace period accounts is configured with
 * (`OrgDeletion:GraceDays`, 0-90). 0 means the next sweep runs it, within
 * minutes, but it can still be canceled until then. Unknown (an older
 * accounts) names no number rather than guess one.
 */
export const graceHint = (days: number | undefined): string => {
  const rest = "The organization is suspended meanwhile and you can cancel.";
  if (days === undefined) return rest;
  if (days === 0) {
    return "The grace period is 0 days, so it runs within minutes. The organization is suspended until then and you can cancel before it runs.";
  }
  return `${days} ${days === 1 ? "day" : "days"}. ${rest}`;
};

/**
 * Deleting an organization (orgs:organizations:delete): type its name, say
 * why, and choose between the grace period (suspended meanwhile, can be
 * canceled) and deleting now. Members keep their own accounts.
 */
export const DeleteOrgDialog = ({
  org,
  graceDays,
  onClose,
}: {
  org: PlatformOrg;
  /** From the list or detail payload; undefined if accounts didn't send it. */
  graceDays?: number;
  onClose: () => void;
}) => {
  const request = useRequestOrgDeletion();
  const [reason, setReason] = useState("");
  const [when, setWhen] = useState<When>("grace");
  const trimmed = reason.trim();
  const reasonValid = trimmed.length >= REASON_MIN && trimmed.length <= REASON_MAX;

  return (
    <ConfirmDestructive
      open
      onOpenChange={(open) => !open && onClose()}
      mode="type"
      phrase={org.name}
      title={`Delete ${org.name}?`}
      description="Members keep their own accounts, but lose everything this organization gave them."
      confirmLabel={when === "immediate" ? "Delete now" : "Schedule deletion"}
      confirmDisabled={!reasonValid}
      pending={request.isPending}
      onConfirm={() =>
        request.mutate(
          { orgId: org.id, reason: trimmed, immediate: when === "immediate" },
          { onSuccess: onClose },
        )
      }
    >
      <ul className="text-muted-foreground list-disc space-y-1 pl-5 text-sm">
        <li>Memberships end; invites, roles, domains and SSO are removed.</li>
        <li>
          Its courses and quizzes are archived (certificates already issued stay), open competitions
          close, and its listings come down.
        </li>
        <li>
          Subscriptions stop with no further charges and saved cards are removed. Invoices, payments
          and the wallet ledger are kept.
        </li>
      </ul>

      <RadioGroup
        value={when}
        onValueChange={(v) => setWhen(v as When)}
        className="grid gap-2"
        aria-label="When to delete"
      >
        <Label
          htmlFor="org-deletion-grace"
          className="border-border flex cursor-pointer items-start gap-2 rounded-xs border p-3 font-normal"
        >
          <RadioGroupItem id="org-deletion-grace" value="grace" className="mt-0.5" />
          <span>
            <span className="text-foreground block">After the grace period</span>
            <span className="text-muted-foreground block text-xs">{graceHint(graceDays)}</span>
          </span>
        </Label>
        <Label
          htmlFor="org-deletion-now"
          className="border-border flex cursor-pointer items-start gap-2 rounded-xs border p-3 font-normal"
        >
          <RadioGroupItem id="org-deletion-now" value="immediate" className="mt-0.5" />
          <span>
            <span className="text-foreground block">Now</span>
            <span className="text-muted-foreground block text-xs">
              Runs within minutes and can't be undone.
            </span>
          </span>
        </Label>
      </RadioGroup>

      <Field
        label="Reason"
        htmlFor="org-deletion-reason"
        hint={`Required, ${REASON_MIN} to ${REASON_MAX} characters. Kept for staff; not sent to the organization.`}
      >
        <Textarea
          id="org-deletion-reason"
          value={reason}
          maxLength={REASON_MAX}
          rows={3}
          onChange={(e) => setReason(e.target.value)}
        />
      </Field>
    </ConfirmDestructive>
  );
};
