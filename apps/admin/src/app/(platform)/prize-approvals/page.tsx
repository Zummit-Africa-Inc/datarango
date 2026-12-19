"use client";

import { BadgeCheck } from "lucide-react";
import { useMemo, useState } from "react";

import { useStaffPermission } from "@datarango/auth";
import {
  Badge,
  Button,
  DataTable,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  PageLayout,
  PrizeSummary,
  Skeleton,
  TabList,
  Textarea,
  createColumns,
  useClientPage,
  type Column,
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
  const items = useMemo(() => data?.competitions ?? [], [data]);
  const paged = useClientPage(items);
  const columns = useMemo(
    () =>
      createColumns<Competition>({
        columns: [
          {
            id: "competition",
            header: "Competition",
            cell: ({ row: { original: c } }) => (
              <div>
                <span className="text-foreground block font-medium">{c.title}</span>
                <span className="text-muted-foreground font-mono text-xs">{c.slug}</span>
              </div>
            ),
          },
          {
            id: "organizer",
            header: "Organizer",
            cell: ({ row: { original: c } }) => (
              <Badge appearance="outline" tone="neutral">
                {c.orgId ? "Organization" : "Creator"}
              </Badge>
            ),
          },
          {
            id: "prize",
            header: "Prize",
            cell: ({ row: { original: c } }) => (
              <div className="min-w-64 whitespace-normal">
                <PrizeSummary prize={c.prize} />
              </div>
            ),
          },
          {
            id: "updated",
            header: "Updated",
            cell: ({ row: { original: c } }) => (
              <span className="text-muted-foreground text-sm">{formatDate(c.updatedAt)}</span>
            ),
          },
          {
            id: "decision",
            header: () => <span className="block text-right">Decision</span>,
            enableSorting: false,
            cell: ({ row: { original: c } }) =>
              status === "pending" ? (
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
                <span className="text-muted-foreground block text-right text-sm">
                  {c.prizeApproval?.note ?? (status === "approved" ? "Approved" : "")}
                </span>
              ),
          },
        ] satisfies Column<Competition>[],
      }),
    [status, review],
  );

  if (!canApprove) {
    return (
      <PageLayout title="Prize Approvals" subtitle="Competitions offering prize money.">
        <div className="border-border bg-card rounded-xs border px-6 py-12 text-center">
          <p className="font-display text-foreground text-lg">You can&apos;t approve prize money</p>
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
      <TabList
        activeTab={status}
        onTabChange={(v) => setStatus(v as PrizeReviewStatus)}
        tabs={[
          { value: "pending", label: "Waiting" },
          { value: "approved", label: "Approved" },
          { value: "rejected", label: "Not approved" },
        ]}
      />

      {isLoading ? (
        <Skeleton skeleton="table" rows={4} columns={5} />
      ) : items.length === 0 ? (
        <div className="border-border bg-card rounded-xs border px-6 py-16 text-center">
          <BadgeCheck className="text-muted-foreground mx-auto size-8" strokeWidth={1.5} />
          <p className="font-display text-foreground mt-3 text-lg">Nothing here</p>
          <p className="text-muted-foreground mt-1 text-sm">
            {status === "pending"
              ? "No prize money is waiting for a decision."
              : "No decisions yet."}
          </p>
        </div>
      ) : (
        <DataTable columns={columns} data={paged.rows} {...paged.table} />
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
