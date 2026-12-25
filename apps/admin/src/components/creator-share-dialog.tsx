"use client";

import { useEffect, useState } from "react";

import { useStaffPermission } from "@datarango/auth";
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Label,
  Skeleton,
} from "@datarango/ui";

import { formatDate } from "@/components/people-ui";
import { useCreatorShare, useSetCreatorShare } from "@/hooks/rewards";

const money = (minor: number, currency: string) =>
  new Intl.NumberFormat(undefined, { style: "currency", currency }).format(minor / 100);

/**
 * A creator's share of token sales: what applies now, the platform default,
 * and (with rewards:rules:manage) giving them their own. The server refuses
 * a share that would pay more for a token than a token sells for.
 */
export const CreatorShareDialog = ({
  creatorId,
  name,
  onClose,
}: {
  creatorId: string;
  name: string;
  onClose: () => void;
}) => {
  const canManage = useStaffPermission("rewards:rules:manage");
  const { data: share, isLoading } = useCreatorShare(creatorId);
  const save = useSetCreatorShare();
  const [percent, setPercent] = useState("");
  const [reason, setReason] = useState("");

  useEffect(() => {
    if (share) setPercent(String(share.sharePercent));
  }, [share]);

  const value = Number(percent);
  const valid = percent.trim() !== "" && Number.isInteger(value) && value >= 0;
  const tooHigh = !!share && valid && value > share.maxPercent;
  const unchanged = !!share && valid && value === share.sharePercent;
  const canSave = valid && !tooHigh && !unchanged && reason.trim().length >= 3 && !save.isPending;

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Share of token sales</DialogTitle>
          <DialogDescription>
            What {name} is paid when a learner buys their course with bought tokens. Free tokens
            earn nothing. A change applies to sales from now on.
          </DialogDescription>
        </DialogHeader>

        {isLoading || !share ? (
          <Skeleton skeleton="table" rows={3} columns={2} />
        ) : (
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              save.mutate(
                { creatorId, sharePercent: value, reason: reason.trim() },
                { onSuccess: () => setReason("") },
              );
            }}
          >
            <dl className="grid grid-cols-2 gap-3 text-sm">
              <div>
                <dt className="text-muted-foreground text-xs">Share now</dt>
                <dd className="font-medium tabular-nums">
                  {share.sharePercent}%{share.isDefault ? " (platform default)" : ""}
                </dd>
              </div>
              <div>
                <dt className="text-muted-foreground text-xs">Paid per bought token</dt>
                <dd className="font-medium tabular-nums">
                  {money(share.payoutMinorPerToken, share.currency)}
                </dd>
              </div>
            </dl>

            {canManage && (
              <>
                <div className="space-y-1.5">
                  <Label htmlFor="creator-share">Share (%)</Label>
                  <Input
                    id="creator-share"
                    type="number"
                    inputMode="numeric"
                    min={0}
                    max={share.maxPercent}
                    step={1}
                    required
                    value={percent}
                    onChange={(e) => setPercent(e.target.value)}
                  />
                  <p
                    className={
                      tooHigh ? "text-destructive text-xs" : "text-muted-foreground text-xs"
                    }
                  >
                    Up to {share.maxPercent}%. Above that a creator is paid more for a token than
                    the platform keeps from the cheapest token it sells. The platform default is{" "}
                    {share.defaultPercent}%.
                  </p>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="creator-share-reason">Reason</Label>
                  <Input
                    id="creator-share-reason"
                    maxLength={500}
                    required
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    placeholder="Kept in this creator's share history"
                  />
                </div>
              </>
            )}

            {share.history.length > 0 && (
              <div className="space-y-1.5">
                <p className="text-muted-foreground text-xs">History</p>
                <ul className="max-h-40 space-y-1.5 overflow-y-auto text-xs">
                  {share.history.map((change) => (
                    <li key={change.id} className="flex justify-between gap-3">
                      <span>
                        <span className="font-medium tabular-nums">
                          {change.sharePercent === null
                            ? "Platform default"
                            : `${change.sharePercent}%`}
                        </span>{" "}
                        <span className="text-muted-foreground">{change.reason}</span>
                      </span>
                      <span className="text-muted-foreground shrink-0">
                        {formatDate(change.at)}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <DialogFooter>
              <Button type="button" variant="outline" onClick={onClose}>
                Close
              </Button>
              {canManage && !share.isDefault && (
                <Button
                  type="button"
                  variant="outline"
                  disabled={reason.trim().length < 3 || save.isPending}
                  onClick={() =>
                    save.mutate(
                      { creatorId, sharePercent: null, reason: reason.trim() },
                      { onSuccess: () => setReason("") },
                    )
                  }
                >
                  Use platform default
                </Button>
              )}
              {canManage && (
                <Button type="submit" disabled={!canSave}>
                  {save.isPending ? "Saving…" : "Save share"}
                </Button>
              )}
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
};
