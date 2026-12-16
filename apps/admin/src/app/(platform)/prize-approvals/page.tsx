"use client";

import { BadgeCheck } from "lucide-react";
import { useState } from "react";

import { useStaffPermission } from "@datarango/auth";
import {
  Badge,
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  PageLayout,
  PrizeSummary,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Textarea,
  ToggleGroup,
  ToggleGroupItem,
} from "@datarango/ui";

import { formatDate } from "@/components/people-ui";
import {
  usePrizeReviews,
  useReviewPrize,
  type Competition,
  type PrizeReviewStatus,
} from "@/hooks/arena";

/**
 * Competitions offering prize money wait here for a platform decision; arena
 * will not open one until it is approved. Any change to the prize sends it back.
 */
export default function PrizeApprovalsPage() {
  const canApprove = useStaffPermission("arena:prizes:approve");
  const [status, setStatus] = useState<PrizeReviewStatus>("pending");
  const { data, isLoading } = usePrizeReviews(status);
  const review = useReviewPrize();
  const [rejecting, setRejecting] = useState<Competition | null>(null);
  const items = data?.competitions ?? [];

  if (!canApprove) {
    return (
      <PageLayout title="Prize Approvals" subtitle="Competitions offering prize money.">
        <div className="border-hairline bg-card rounded-xs border px-6 py-12 text-center">
          <p className="font-heading text-ink text-lg">You can&apos;t approve prize money</p>
          <p className="text-muted-foreground mx-auto mt-1 max-w-md text-sm">
            This needs the arena:prizes:approve permission. Ask a Super admin for a role that
            includes it.
          </p>
        </div>
      </PageLayout>
    );
  }

  return (
    <PageLayout
      title="Prize Approvals"
      subtitle="Competitions offering prize money can't open until a platform admin approves the prize."
    >
      <ToggleGroup
        type="single"
        variant="outline"
        value={status}
        onValueChange={(v) => v && setStatus(v as PrizeReviewStatus)}
      >
        <ToggleGroupItem value="pending">Waiting</ToggleGroupItem>
        <ToggleGroupItem value="approved">Approved</ToggleGroupItem>
        <ToggleGroupItem value="rejected">Not approved</ToggleGroupItem>
      </ToggleGroup>

      {isLoading ? (
        <Skeleton skeleton="table" rows={4} columns={5} />
      ) : items.length === 0 ? (
        <div className="border-hairline bg-card rounded-xs border px-6 py-16 text-center">
          <BadgeCheck className="text-muted-foreground mx-auto size-8" strokeWidth={1.5} />
          <p className="font-heading text-ink mt-3 text-lg">Nothing here</p>
          <p className="text-muted-foreground mt-1 text-sm">
            {status === "pending"
              ? "No prize money is waiting for a decision."
              : "No decisions yet."}
          </p>
        </div>
      ) : (
        <div className="border-hairline overflow-x-auto rounded-xs border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Competition</TableHead>
                <TableHead>Organizer</TableHead>
                <TableHead className="min-w-64">Prize</TableHead>
                <TableHead>Updated</TableHead>
                <TableHead className="text-right">Decision</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((c) => (
                <TableRow key={c.id}>
                  <TableCell>
                    <span className="text-ink block font-medium">{c.title}</span>
                    <span className="text-muted-foreground font-code text-xs">{c.slug}</span>
                  </TableCell>
                  <TableCell className="text-sm">
                    {c.orgId ? (
                      <Badge appearance="outline" tone="neutral">
                        Organization
                      </Badge>
                    ) : (
                      <Badge appearance="outline" tone="neutral">
                        Creator
                      </Badge>
                    )}
                  </TableCell>
                  <TableCell>
                    <PrizeSummary prize={c.prize} />
                  </TableCell>
                  <TableCell className="text-muted-foreground text-sm whitespace-nowrap">
                    {formatDate(c.updatedAt)}
                  </TableCell>
                  <TableCell className="text-right">
                    {status === "pending" ? (
                      <div className="flex justify-end gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={review.isPending}
                          onClick={() => setRejecting(c)}
                        >
                          Don&apos;t approve
                        </Button>
                        <Button
                          size="sm"
                          disabled={review.isPending}
                          onClick={() => review.mutate({ competitionId: c.id, approve: true })}
                        >
                          Approve
                        </Button>
                      </div>
                    ) : (
                      <span className="text-muted-foreground text-sm">
                        {c.prizeApproval?.note ?? (status === "approved" ? "Approved" : "")}
                      </span>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {rejecting && (
        <RejectDialog
          competition={rejecting}
          pending={review.isPending}
          onCancel={() => setRejecting(null)}
          onConfirm={(note) =>
            review.mutate(
              { competitionId: rejecting.id, approve: false, note },
              { onSuccess: () => setRejecting(null) },
            )
          }
        />
      )}
    </PageLayout>
  );
}

const RejectDialog = ({
  competition,
  pending,
  onCancel,
  onConfirm,
}: {
  competition: Competition;
  pending: boolean;
  onCancel: () => void;
  onConfirm: (note: string) => void;
}) => {
  const [note, setNote] = useState("");
  return (
    <Dialog open onOpenChange={(o) => !o && onCancel()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Don&apos;t approve the prize for {competition.title}?</DialogTitle>
          <DialogDescription>
            The organizer sees your reason. They can change the prize, which sends it back here.
          </DialogDescription>
        </DialogHeader>
        <Textarea
          autoFocus
          rows={4}
          placeholder="Why the prize money isn't approved"
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />
        <DialogFooter>
          <Button variant="ghost" onClick={onCancel}>
            Cancel
          </Button>
          <Button
            variant="destructive"
            disabled={pending || note.trim().length === 0}
            onClick={() => onConfirm(note.trim())}
          >
            Don&apos;t approve
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
