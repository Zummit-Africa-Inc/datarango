"use client";

import { useState } from "react";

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

import { RolePicker } from "@/components/role-picker";
import {
  useSetStaffActive,
  useSetStaffRoles,
  type StaffAccount,
  type StaffStatus,
} from "@/hooks/people";

export const STAFF_STATUS: Record<
  StaffStatus,
  { label: string; tone: "success" | "warning" | "danger" }
> = {
  active: { label: "Active", tone: "success" },
  invited: { label: "Invited", tone: "warning" },
  deactivated: { label: "Deactivated", tone: "danger" },
};

/** Which roles a staff account holds. */
export const StaffRolesDialog = ({
  account,
  onClose,
}: {
  account: StaffAccount;
  onClose: () => void;
}) => {
  const save = useSetStaffRoles();
  const [roleIds, setRoleIds] = useState(account.roles.map((r) => r.id));

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-150">
        <DialogHeader>
          <DialogTitle>Roles for {account.displayName}</DialogTitle>
          <DialogDescription>{account.email}</DialogDescription>
        </DialogHeader>
        <RolePicker selected={roleIds} onChange={setRoleIds} />
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button
            disabled={save.isPending}
            onClick={() => save.mutate({ accountId: account.id, roleIds }, { onSuccess: onClose })}
          >
            Save
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

/** Hold to switch a staff account off. */
export const DeactivateStaffDialog = ({
  account,
  onClose,
}: {
  account: StaffAccount;
  onClose: () => void;
}) => {
  const setActive = useSetStaffActive();
  return (
    <ConfirmDestructive
      open
      onOpenChange={(open) => !open && onClose()}
      title={`Deactivate ${account.displayName}?`}
      description="They can't sign in, and any open admin session ends within ten minutes. Their roles are kept, so reactivating restores the same access. They're emailed either way."
      confirmLabel="Hold to deactivate"
      pending={setActive.isPending}
      onConfirm={() =>
        setActive.mutate({ accountId: account.id, active: false }, { onSuccess: onClose })
      }
    />
  );
};
