"use client";

import { AlertTriangle } from "lucide-react";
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

const people = (n: number) => `${n.toLocaleString()} ${n === 1 ? "person" : "people"}`;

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
            {mode === "creator" ? "Unpublish" : "Force unpublish"} {title}?
          </DialogTitle>
          <DialogDescription>
            It goes back to draft and disappears from the catalog
            {mode === "organization" ? " and from your members" : ""}. Its author can edit it and
            publish it again.
          </DialogDescription>
        </DialogHeader>

        {checking || !check ? (
          <p className="text-foreground-muted text-sm">Checking who&apos;s taking it…</p>
        ) : active === 0 ? (
          <p className="text-foreground text-sm">
            Nobody is part-way through this course.
            {completed > 0 &&
              ` ${people(completed)} finished it; they keep their certificates but can no longer open the course.`}
          </p>
        ) : (
          <div className="border-danger/40 bg-danger-soft/40 flex gap-3 rounded-md border p-3 text-sm">
            <AlertTriangle className="text-danger mt-0.5 size-4 shrink-0" />
            <p className="text-foreground">
              {people(active)} {active === 1 ? "is" : "are"} part-way through this course.{" "}
              {mode === "creator"
                ? "You can unpublish it once nobody is still taking it."
                : "They lose access straight away, and their progress stays saved in case it's published again."}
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
            <span className="text-foreground">Take it from {people(active)} anyway</span>
          </label>
        )}

        {needsReason && (
          <div className="space-y-1.5">
            <Label htmlFor="unpublish-reason">Reason</Label>
            <Textarea
              id="unpublish-reason"
              value={reason}
              maxLength={1000}
              rows={3}
              onChange={(e) => setReason(e.target.value)}
              placeholder={
                mode === "staff"
                  ? "What's wrong, and what the creator needs to fix"
                  : "Why it's coming down. The author is told."
              }
            />
          </div>
        )}

        <DialogFooter>
          <DialogClose asChild>
            <Button variant="outline">{blocked ? "Close" : "Cancel"}</Button>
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
              {pending ? "Unpublishing…" : mode === "creator" ? "Unpublish" : "Force unpublish"}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
