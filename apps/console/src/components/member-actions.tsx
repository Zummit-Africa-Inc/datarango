"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";

import { usePermission, useUser } from "@datarango/auth";
import {
  Button,
  ConfirmDestructive,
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
  const t = useTranslations(`console.memberAction.${action}`);
  const ta = useTranslations("console.memberAction");
  const tc = useTranslations("console.common");
  const confirm = () =>
    mutation.mutate(
      { targetUserId: member.userId },
      {
        onSuccess: () => {
          onClose();
          onDone?.();
        },
      },
    );

  // Suspending and removing take access away: they are held to confirm.
  if (action !== "restore") {
    return (
      <ConfirmDestructive
        open
        onOpenChange={(open) => !open && onClose()}
        title={t("title", { name: memberLabel(member) })}
        description={t("body")}
        confirmLabel={action === "suspend" ? ta("suspend.hold") : ta("delete.hold")}
        pending={mutation.isPending}
        onConfirm={confirm}
      />
    );
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t("title", { name: memberLabel(member) })}</DialogTitle>
          <DialogDescription>{t("body")}</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>
            {tc("cancel")}
          </Button>
          <Button disabled={mutation.isPending} onClick={confirm}>
            {mutation.isPending ? t("pending") : t("confirm")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

/** Holds which member and action a confirmation dialog is open for. */
export const useMemberActionDialog = () =>
  useState<{ member: OrgMember; action: MemberAction } | null>(null);
