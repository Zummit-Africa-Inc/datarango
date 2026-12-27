"use client";

import { Ban, FileText, Send } from "lucide-react";
import { useMemo, useState } from "react";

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
  Skeleton,
  SubTabList,
  createColumns,
  type Column,
} from "@datarango/ui";

import { SearchBox, formatDate, formatRelative, useDebounced } from "@/components/people-ui";
import { ReasonDialog } from "@/components/reason-dialog";
import {
  useCreatorApplications,
  useDeclineApplication,
  useInviteApplicant,
  type CreatorApplication,
  type CreatorApplicationStatus,
} from "@/hooks/people";

const PAGE_SIZE = 25;

const TONE = { pending: "warning", invited: "success", declined: "neutral" } as const;
const LABEL = { pending: "Waiting", invited: "Invited", declined: "Declined" } as const;

/**
 * People who applied to become creators on the public form. Accepting one
 * emails them an invitation; until they accept that, they have no account.
 */
export const CreatorApplications = ({ canManage }: { canManage: boolean }) => {
  const [status, setStatus] = useState<CreatorApplicationStatus | "all">("pending");
  const [input, setInput] = useState("");
  const query = useDebounced(input.trim());
  const [page, setPage] = useState(1);
  const [openId, setOpenId] = useState<string | null>(null);
  const [declining, setDeclining] = useState<CreatorApplication | null>(null);
  const { data, isLoading } = useCreatorApplications({
    status: status === "all" ? undefined : status,
    query,
    page,
    pageSize: PAGE_SIZE,
  });
  const decline = useDeclineApplication();
  const items = data?.items ?? [];
  const open = items.find((a) => a.id === openId);

  const columns = useMemo(
    () =>
      createColumns<CreatorApplication>({
        columns: [
          {
            id: "person",
            header: "Applicant",
            cell: ({ row: { original: a } }) => (
              <div className="min-w-48">
                <span className="text-foreground block truncate font-medium">{a.name}</span>
                <span className="text-muted-foreground block truncate text-xs">{a.email}</span>
              </div>
            ),
          },
          {
            id: "topics",
            header: "Wants to teach",
            cell: ({ row: { original: a } }) => (
              <span className="line-clamp-2 max-w-md min-w-48 text-sm whitespace-normal">
                {a.topics}
              </span>
            ),
          },
          {
            id: "status",
            header: "Status",
            cell: ({ row: { original: a } }) => (
              <Badge appearance="soft" tone={TONE[a.status]}>
                {LABEL[a.status]}
              </Badge>
            ),
          },
          {
            id: "applied",
            header: "Applied",
            cell: ({ row: { original: a } }) => (
              <span className="text-muted-foreground text-xs">{formatRelative(a.createdAt)}</span>
            ),
          },
        ] satisfies Column<CreatorApplication>[],
        onRowClick: (row) => setOpenId(row.original.id),
      }),
    [],
  );

  return (
    <div className="space-y-4">
      <SubTabList
        activeTab={status}
        onTabChange={(v) => {
          setStatus(v as CreatorApplicationStatus | "all");
          setPage(1);
        }}
        tabs={[
          { value: "pending", label: "Waiting", count: data?.pending },
          { value: "invited", label: "Invited" },
          { value: "declined", label: "Declined" },
          { value: "all", label: "All" },
        ]}
      />
      <SearchBox
        label="Search applications"
        placeholder="Search by name or email"
        value={input}
        onChange={(v) => {
          setInput(v);
          setPage(1);
        }}
      />
      {isLoading ? (
        <Skeleton skeleton="table" rows={5} columns={4} />
      ) : (
        <DataTable
          columns={columns}
          data={items}
          total={data?.total ?? 0}
          page={page}
          pageSize={PAGE_SIZE}
          onPageChange={setPage}
          showPageSizeChange={false}
          empty={{
            icon: FileText,
            title: query
              ? "No applications match"
              : status === "pending"
                ? "No applications waiting"
                : "No applications here",
            description: "Applications from the For creators page show up here.",
          }}
        />
      )}
      {open && !declining && (
        <ApplicationDialog
          application={open}
          canManage={canManage}
          onClose={() => setOpenId(null)}
          onDecline={() => setDeclining(open)}
        />
      )}
      {declining && (
        <ReasonDialog
          destructive
          title={`Decline ${declining.name}'s application?`}
          description="They aren't told. They can apply again with the same address."
          confirmLabel="Hold to decline"
          pending={decline.isPending}
          onClose={() => setDeclining(null)}
          onConfirm={(reason) =>
            decline.mutate(
              { applicationId: declining.id, reason },
              {
                onSuccess: () => {
                  setDeclining(null);
                  setOpenId(null);
                },
              },
            )
          }
        />
      )}
    </div>
  );
};

const Answer = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <div>
    <dt className="text-muted-foreground text-xs">{label}</dt>
    <dd className="text-foreground mt-1 text-sm break-words whitespace-pre-wrap">{children}</dd>
  </div>
);

/** One application in full, with the two decisions. */
const ApplicationDialog = ({
  application: a,
  canManage,
  onClose,
  onDecline,
}: {
  application: CreatorApplication;
  canManage: boolean;
  onClose: () => void;
  onDecline: () => void;
}) => {
  const invite = useInviteApplicant();
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{a.name}</DialogTitle>
          <DialogDescription>
            {a.email}, applied {formatDate(a.createdAt)}
          </DialogDescription>
        </DialogHeader>
        <dl className="space-y-4">
          <Answer label="Wants to teach">{a.topics}</Answer>
          <Answer label="Experience">{a.experience}</Answer>
          {a.link && (
            <Answer label="Link">
              <a
                className="text-primary underline underline-offset-4"
                href={a.link}
                rel="noopener noreferrer nofollow"
                target="_blank"
              >
                {a.link}
              </a>
            </Answer>
          )}
          {a.reviewedAt && (
            <Answer label={LABEL[a.status]}>
              {formatDate(a.reviewedAt)}
              {a.reviewedByName ? ` by ${a.reviewedByName}` : ""}
            </Answer>
          )}
          {a.declineReason && <Answer label="Reason, for staff only">{a.declineReason}</Answer>}
        </dl>
        {a.status === "pending" && a.emailInUse && (
          <p className="bg-muted text-foreground rounded-lg p-3 text-sm">
            This address already has a Datarango account, and creators need one used for nothing
            else. Ask them for another address, then use Invite creator.
          </p>
        )}
        {a.status === "pending" && canManage && (
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onDecline}>
              <Ban className="size-4" />
              Decline
            </Button>
            <Button
              type="button"
              disabled={a.emailInUse || invite.isPending}
              onClick={() => invite.mutate({ applicationId: a.id }, { onSuccess: onClose })}
            >
              <Send className="size-4" />
              {invite.isPending ? "Sending…" : "Send invitation"}
            </Button>
          </DialogFooter>
        )}
      </DialogContent>
    </Dialog>
  );
};
