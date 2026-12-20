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
import { Input } from "../ui/input";
import { Label } from "../ui/label";
import { HoldToConfirmButton } from "./hold-to-confirm";

/**
 * The one way to confirm a destructive action anywhere on the platform.
 *
 * - `mode="type"`: the person types a phrase before the button unlocks. Use
 *   it for irreversible deletion of a named thing (an organization, course,
 *   competition, dataset, quiz, role, flag, staff account): pass the thing's
 *   name as `phrase`. Without a phrase they type the word for "DELETE" in
 *   their language.
 * - `mode="hold"` (default): the person holds the button until it fills.
 *   Use it for everything else that removes, revokes, cancels or ends
 *   something.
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
  mode = "hold",
  phrase,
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
  mode?: "type" | "hold";
  /** What to type in `type` mode; defaults to the localized "DELETE". */
  phrase?: string;
  /** Button text; defaults to "Delete" (type) or "Hold to delete" (hold). */
  confirmLabel?: ReactNode;
  /** Keeps the confirmation locked, e.g. while a required reason is empty. */
  confirmDisabled?: boolean;
  pending?: boolean;
  onConfirm: () => void;
}) => {
  const t = useTranslations("confirmDestructive");
  const [ownOpen, setOwnOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const isOpen = open ?? ownOpen;
  const target = phrase?.trim() || t("typeWord");
  const typedMatches = typed.trim().toLocaleLowerCase() === target.toLocaleLowerCase();

  const setOpen = (next: boolean) => {
    if (!next) setTyped("");
    if (open === undefined) setOwnOpen(next);
    onOpenChange?.(next);
  };

  return (
    <Dialog open={isOpen} onOpenChange={setOpen}>
      {trigger && <DialogTrigger asChild>{trigger}</DialogTrigger>}
      <DialogContent className="sm:max-w-md">
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (mode === "type" && typedMatches && !confirmDisabled && !pending) onConfirm();
          }}
        >
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
            {description && <DialogDescription>{description}</DialogDescription>}
          </DialogHeader>

          {children}

          {mode === "type" && (
            <div className="space-y-1.5">
              <Label htmlFor="confirm-destructive-phrase" className="block break-words">
                {t.rich("typeLabel", {
                  phrase: target,
                  strong: (chunks) => (
                    <strong className="text-foreground font-mono break-all">{chunks}</strong>
                  ),
                })}
              </Label>
              <Input
                id="confirm-destructive-phrase"
                autoComplete="off"
                spellCheck={false}
                value={typed}
                onChange={(e) => setTyped(e.target.value)}
                aria-invalid={typed.length > 0 && !typedMatches}
              />
            </div>
          )}

          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
              {t("cancel")}
            </Button>
            {mode === "type" ? (
              <Button
                type="submit"
                variant="destructive"
                disabled={!typedMatches || confirmDisabled || pending}
              >
                {pending ? t("working") : (confirmLabel ?? t("delete"))}
              </Button>
            ) : (
              <HoldToConfirmButton
                onConfirm={onConfirm}
                disabled={confirmDisabled}
                pending={pending}
              >
                {confirmLabel ?? t("holdToDelete")}
              </HoldToConfirmButton>
            )}
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};
