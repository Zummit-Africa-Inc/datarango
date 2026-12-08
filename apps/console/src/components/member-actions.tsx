"use client";

import { useState } from "react";

import { usePermission, useUser } from "@datarango/auth";
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@datarango/ui";

import {
  memberLabel,
  useDeactivateMember,
  useRestoreMember,
  useSuspendMember,
  type OrgMember,
} from "@/hooks/orgs";

/**
 * What the signed-in person may do to one member. Each action has its own
 * permission, matching what accounts checks on the server:
 *
 * - view: `org.members.view`
 * - edit (role): `org.members.manage`
 * - suspend / restore: `org.members.suspend`
 * - delete (remove from the org): `org.members.delete`
 *
 * The owner, removed members and yourself can't be edited, suspended or
 * removed, so those are off whatever the permissions say.
 */
export const useMemberActions = (member: OrgMember | null | undefined) => {
  const me = useUser();
  const canView = usePermission("org.members.view");
  const canManage = usePermission("org.members.manage");
  const canSuspend = usePermission("org.members.suspend");
  const canDelete = usePermission("org.members.delete");

  const actionable =
    !!member && member.active && member.role !== "owner" && member.userId !== me?.id;

  return {
    view: canView,
    edit: actionable && canManage && !member.suspended,
    suspend: actionable && canSuspend && !member.suspended,
    restore: actionable && canSuspend && member.suspended,
    delete: actionable && canDelete,
  };
};

export type MemberAction = "suspend" | "restore" | "delete";

const COPY: Record<
  MemberAction,
  { title: (name: string) => string; body: string; confirm: string; pending: string }
> = {
  suspend: {
    title: (name) => `Suspend ${name}?`,
    body: "They lose access to this organization and its courses within a minute, but stay a member: their role, seat and progress are kept. Restore them to give everything back.",
    confirm: "Suspend",
    pending: "Suspending…",
  },
  restore: {
    title: (name) => `Restore ${name}?`,
    body: "They get their access back with the same role they had before.",
    confirm: "Restore",
    pending: "Restoring…",
  },
  delete: {
    title: (name) => `Remove ${name}?`,
    body: "They're removed from this organization and lose access straight away, and their seat is freed. Their own learning history stays theirs. You can invite them again later.",
    confirm: "Remove",
    pending: "Removing…",
  },
};

/** Confirms a suspend, restore or delete before sending it. */
export const MemberActionDialog = ({
  orgId,
  member,
  action,
  onClose,
  onDone,
}: {
  orgId: string;
  member: OrgMember;
  action: MemberAction;
  onClose: () => void;
  onDone?: () => void;
}) => {
  const suspend = useSuspendMember(orgId);
  const restore = useRestoreMember(orgId);
  const remove = useDeactivateMember(orgId);
  const mutation = action === "suspend" ? suspend : action === "restore" ? restore : remove;
  const copy = COPY[action];

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{copy.title(memberLabel(member))}</DialogTitle>
          <DialogDescription>{copy.body}</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant={action === "restore" ? "default" : "destructive"}
            disabled={mutation.isPending}
            onClick={() =>
              mutation.mutate(
                { targetUserId: member.userId },
                {
                  onSuccess: () => {
                    onClose();
                    onDone?.();
                  },
                },
              )
            }
          >
            {mutation.isPending ? copy.pending : copy.confirm}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

/** Holds which member and action a confirmation dialog is open for. */
export const useMemberActionDialog = () =>
  useState<{ member: OrgMember; action: MemberAction } | null>(null);
