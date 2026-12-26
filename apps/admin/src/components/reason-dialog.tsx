"use client";

import { useId, useState, type ReactNode } from "react";

import {
  Button,
  ConfirmDestructive,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Textarea,
} from "@datarango/ui";

import { Field } from "@/components/form";

const REASON_MIN = 3;
const REASON_MAX = 500;

/**
 * Asks staff why before acting on somebody's account or money. Destructive
 * actions are held to confirm; the rest are an ordinary button.
 */
export const ReasonDialog = ({
  title,
  description,
  confirmLabel,
  destructive = false,
  disabled = false,
  pending,
  children,
  onConfirm,
  onClose,
}: {
  title: string;
  description: ReactNode;
  confirmLabel: string;
  destructive?: boolean;
  /** Something else in the dialog isn't valid yet. */
  disabled?: boolean;
  pending: boolean;
  /** Extra choices, between the description and the reason. */
  children?: ReactNode;
  onConfirm: (reason: string) => void;
  onClose: () => void;
}) => {
  const id = useId();
  const [reason, setReason] = useState("");
  const trimmed = reason.trim();
  const blocked = disabled || trimmed.length < REASON_MIN;

  const fields = (
    <>
      {children}
      <Field
        label="Reason"
        htmlFor={id}
        hint="Kept in the history for staff. Not sent to the person."
      >
        <Textarea
          id={id}
          rows={3}
          maxLength={REASON_MAX}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
        />
      </Field>
    </>
  );

  if (destructive) {
    return (
      <ConfirmDestructive
        open
        onOpenChange={(open) => !open && onClose()}
        title={title}
        description={description}
        confirmLabel={confirmLabel}
        confirmDisabled={blocked}
        pending={pending}
        onConfirm={() => onConfirm(trimmed)}
      >
        {fields}
      </ConfirmDestructive>
    );
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (!blocked && !pending) onConfirm(trimmed);
          }}
        >
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
            <DialogDescription>{description}</DialogDescription>
          </DialogHeader>
          {fields}
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={blocked || pending}>
              {confirmLabel}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};
