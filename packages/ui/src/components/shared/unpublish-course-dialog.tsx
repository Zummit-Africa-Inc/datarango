"use client";

import { AlertTriangle } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";

import { Button } from "../ui/button";
import { Checkbox } from "../ui/checkbox";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "../ui/dialog";
import { Label } from "../ui/label";
import { Textarea } from "../ui/textarea";

/** What unpublishing would do now, as the server counts it. */
export interface UnpublishCheck {
  activeLearners: number;
  completedLearners: number;
}

export type UnpublishMode =
  /** The author: refused while anyone is part-way through. */
  | "creator"
  /** An organization admin: may force it, with a reason. */
  | "organization"
  /** Platform staff, in an emergency: always forced, with a reason. */
  | "staff";

/**
 * Confirmation for taking a published course back to draft. A draft is
 * invisible to learners, so the dialog says who would lose it. A creator
 * can't go ahead while anyone is part-way through; an organization can force
 * it; staff always force. Forcing needs a reason, which the author is sent.
 */
export const UnpublishCourseDialog = ({
  open,
  onOpenChange,
  title,
  mode,
  check,
  checking,
  pending,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  mode: UnpublishMode;
  check: UnpublishCheck | undefined;
  checking?: boolean;
  pending?: boolean;
  onConfirm: (input: { reason?: string; force: boolean }) => void;
}) => {
  const t = useTranslations("unpublishCourse");
  const [reason, setReason] = useState("");
  const [force, setForce] = useState(false);

  useEffect(() => {
    if (!open) {
      setReason("");
      setForce(false);
    }
  }, [open]);

  const active = check?.activeLearners ?? 0;
  const completed = check?.completedLearners ?? 0;
  const blocked = mode === "creator" && active > 0;
  const needsForce = mode === "organization" && active > 0;
  const needsReason = mode !== "creator";
  const ready =
    !!check &&
    !blocked &&
    (!needsForce || force) &&
    (!needsReason || reason.trim().length > 0) &&
    !pending;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {mode === "creator" ? t("title", { title }) : t("titleForce", { title })}
          </DialogTitle>
          <DialogDescription>
            {mode === "organization" ? t("descriptionOrganization") : t("description")}
          </DialogDescription>
        </DialogHeader>

        {checking || !check ? (
          <p className="text-foreground-muted text-sm">{t("checking")}</p>
        ) : active === 0 ? (
          <p className="text-foreground text-sm">
            {t("nobodyActive")}
            {completed > 0 && ` ${t("completed", { count: completed })}`}
          </p>
        ) : (
          <div className="border-danger/40 bg-danger-soft/40 flex gap-3 rounded-md border p-3 text-sm">
            <AlertTriangle className="text-danger mt-0.5 size-4 shrink-0" />
            <p className="text-foreground">
              {t("active", { count: active })}{" "}
              {mode === "creator" ? t("activeCreator") : t("activeForced")}
            </p>
          </div>
        )}

        {needsForce && check && (
          <label className="flex items-start gap-2 text-sm">
            <Checkbox
              checked={force}
              onCheckedChange={(v) => setForce(v === true)}
              className="mt-0.5"
            />
            <span className="text-foreground">{t("forceConfirm", { count: active })}</span>
          </label>
        )}

        {needsReason && (
          <div className="space-y-1.5">
            <Label htmlFor="unpublish-reason">{t("reason")}</Label>
            <Textarea
              id="unpublish-reason"
              value={reason}
              maxLength={1000}
              rows={3}
              onChange={(e) => setReason(e.target.value)}
              placeholder={mode === "staff" ? t("reasonPlaceholderStaff") : t("reasonPlaceholder")}
            />
          </div>
        )}

        <DialogFooter>
          <DialogClose asChild>
            <Button variant="outline">{blocked ? t("close") : t("cancel")}</Button>
          </DialogClose>
          {!blocked && (
            <Button
              variant="destructive"
              disabled={!ready}
              onClick={() =>
                onConfirm({
                  reason: needsReason ? reason.trim() : undefined,
                  force: mode === "staff" || (needsForce && force),
                })
              }
            >
              {pending ? t("pending") : mode === "creator" ? t("confirm") : t("confirmForce")}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
