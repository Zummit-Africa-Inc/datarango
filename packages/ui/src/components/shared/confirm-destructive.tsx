"use client";

import { useTranslations } from "next-intl";
import { useState, type ReactNode } from "react";

import { Button } from "../ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "../ui/dialog";
import { HoldToConfirmButton } from "./hold-to-confirm";

/**
 * The one way to confirm a destructive action anywhere on the platform: the
 * person holds the button until it fills. Use it for everything that deletes,
 * removes, revokes, cancels or ends something, whatever its size, and say what
 * will be lost in `description`. The label says to hold ("Hold to suspend").
 *
 * Either `trigger` (an element that opens it) or `open` + `onOpenChange`.
 * `children` go between the description and the confirmation, for a reason
 * field or a summary of what will be lost.
 */
export const ConfirmDestructive = ({
  trigger,
  open,
  onOpenChange,
  title,
  description,
  children,
  confirmLabel,
  confirmDisabled = false,
  pending = false,
  onConfirm,
}: {
  trigger?: ReactNode;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  title: ReactNode;
  description?: ReactNode;
  children?: ReactNode;
  /** Button text; defaults to "Hold to delete". */
  confirmLabel?: ReactNode;
  /** Keeps the confirmation locked, e.g. while a required reason is empty. */
  confirmDisabled?: boolean;
  pending?: boolean;
  onConfirm: () => void;
}) => {
  const t = useTranslations("confirmDestructive");
  const [ownOpen, setOwnOpen] = useState(false);
  const isOpen = open ?? ownOpen;

  const setOpen = (next: boolean) => {
    if (open === undefined) setOwnOpen(next);
    onOpenChange?.(next);
  };

  return (
    <Dialog open={isOpen} onOpenChange={setOpen}>
      {trigger && <DialogTrigger asChild>{trigger}</DialogTrigger>}
      <DialogContent className="sm:max-w-md">
        <form
          className="space-y-4"
          // Enter in a field inside must not confirm: only holding does.
          onSubmit={(e) => e.preventDefault()}
        >
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
            {description && <DialogDescription>{description}</DialogDescription>}
          </DialogHeader>

          {children}

          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
              {t("cancel")}
            </Button>
            <HoldToConfirmButton onConfirm={onConfirm} disabled={confirmDisabled} pending={pending}>
              {confirmLabel ?? t("holdToDelete")}
            </HoldToConfirmButton>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};
