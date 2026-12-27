"use client";

import { Ban, FileText, Mail, PenTool, RotateCcw, UserPlus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";

import { useStaffPermission } from "@datarango/auth";
import {
  Badge,
  Button,
  ConfirmDestructive,
  DataTable,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Label,
  PageLayout,
  Skeleton,
  TabList,
  createColumns,
  type Column,
  useTabParam,
} from "@datarango/ui";

import { CreatorApplications } from "@/components/creator-applications";
import { CreatorShareDialog } from "@/components/creator-share-dialog";
import { ExportButton } from "@/components/export-button";
import {
  Notice,
  SearchBox,
  formatDate,
  formatRelative,
  useDebounced,
} from "@/components/people-ui";
import {
  useCreatorApplications,
  useCreatorInvites,
  useInviteCreator,
  usePlatformCreators,
  usePlatformUsers,
  useResendCreatorInvite,
  useRevokeCreatorInvite,
  type CreatorInvite,
  type CreatorInviteStatus,
  type PlatformCreator,
  type PlatformUser,
} from "@/hooks/people";

const CREATOR_TABS = ["creators", "applications", "invitations"] as const;

const PAGE_SIZE = 25;

/**
 * Independent creators: people who publish their own courses (not an
 * organization's, not the platform's), or who have set up a creator profile.
 * Course numbers come from learning; the account (email, status) from
 * accounts, for staff who may see it.
 */
export default function CreatorsPage() {
  const canRead = useStaffPermission("creator:courses:view");
  const canSeeInvites = useStaffPermission("users:accounts:view");
  const canInvite = useStaffPermission("users:accounts:manage");
  const [tab, setTab] = useTabParam(CREATOR_TABS, "creators");
  const [inviting, setInviting] = useState(false);
  // Only for the number on the tab.
  const { data: waiting } = useCreatorApplications({
    status: "pending",
    pageSize: 1,
    enabled: canSeeInvites,
  });

  return (
    <PageLayout
      title="Creators"
      subtitle="People who publish their own courses on Datarango."
      actions={
        canInvite
          ? [
              <Button key="invite" onClick={() => setInviting(true)}>
                <UserPlus className="size-4" />
                Invite creator
              </Button>,
            ]
          : undefined
      }
    >
      {canSeeInvites && (
        <TabList
          activeTab={tab}
          onTabChange={setTab}
          tabs={[
            { value: "creators", label: "Creators", icon: PenTool },
            {
              value: "applications",
              icon: FileText,
              label: (
                <>
                  Applications
                  {!!waiting?.pending && <Badge tone="warning">{waiting.pending}</Badge>}
                </>
              ),
            },
            { value: "invitations", label: "Invitations", icon: Mail },
          ]}
        />
      )}
      {tab === "applications" && canSeeInvites ? (
        <CreatorApplications canManage={canInvite} />
      ) : tab === "invitations" && canSeeInvites ? (
        <Invitations canManage={canInvite} />
      ) : canRead ? (
        <Directory />
      ) : (
        <Notice
          title="You can't see creators"
          body="The creator list needs the creator:courses:view permission."
        />
      )}
      {inviting && (
        <InviteCreatorDialog
          onClose={() => setInviting(false)}
          onSent={() => {
            setInviting(false);
            if (canSeeInvites) setTab("invitations");
          }}
        />
      )}
    </PageLayout>
  );
}

const STATUS_TONE: Record<CreatorInviteStatus, "neutral" | "success" | "warning" | "danger"> = {
  pending: "warning",
  accepted: "success",
  expired: "neutral",
  revoked: "danger",
};

const STATUS_LABEL: Record<CreatorInviteStatus, string> = {
  pending: "Pending",
  accepted: "Accepted",
  expired: "Expired",
  revoked: "Withdrawn",
};

/** Invitations sent, newest first, with resend and withdraw for open ones. */
const Invitations = ({ canManage }: { canManage: boolean }) => {
  const [status, setStatus] = useState<CreatorInviteStatus | "all">("all");
  const [input, setInput] = useState("");
  const query = useDebounced(input.trim());
  const [page, setPage] = useState(1);
  const { data, isLoading } = useCreatorInvites({
    status: status === "all" ? undefined : status,
    query,
    page,
    pageSize: PAGE_SIZE,
  });
  const resend = useResendCreatorInvite();
  const revoke = useRevokeCreatorInvite();
  const [withdrawing, setWithdrawing] = useState<CreatorInvite | null>(null);
  const items = data?.items ?? [];

  const columns = useMemo(
    () =>
      createColumns<CreatorInvite>({
        columns: [
          {
            id: "person",
            header: "Invited",
            cell: ({ row: { original: i } }) => (
              <div className="min-w-56">
                <span className="text-foreground block truncate font-medium">
                  {i.name || i.email}
                </span>
                {i.name && (
                  <span className="text-muted-foreground block truncate text-xs">{i.email}</span>
                )}
              </div>
            ),
          },
          {
            id: "status",
            header: "Status",
            cell: ({ row: { original: i } }) => (
              <Badge appearance="soft" tone={STATUS_TONE[i.status]}>
                {STATUS_LABEL[i.status]}
              </Badge>
            ),
          },
          {
            id: "sent",
            header: "Last sent",
            cell: ({ row: { original: i } }) => (
              <span className="text-muted-foreground text-xs">
                {formatRelative(i.lastSentAt)}
                {i.sendCount > 1 ? ` · sent ${i.sendCount} times` : ""}
                {i.invitedByName ? ` · by ${i.invitedByName}` : ""}
              </span>
            ),
          },
          {
            id: "when",
            header: "Accepted / expires",
            cell: ({ row: { original: i } }) => (
              <span className="text-muted-foreground text-xs">
                {i.acceptedAt
                  ? `Accepted ${formatDate(i.acceptedAt)}`
                  : i.status === "pending"
                    ? `Expires ${formatDate(i.expiresAt)}`
                    : "—"}
              </span>
            ),
          },
        ] satisfies Column<CreatorInvite>[],
        actions: canManage
          ? (i) =>
              i.status === "accepted"
                ? []
                : [
                    {
                      label: i.status === "pending" ? "Send again" : "Send a new invitation",
                      icon: RotateCcw,
                      onClick: () => resend.mutate({ inviteId: i.id }),
                    },
                    ...(i.status === "pending"
                      ? [
                          {
                            label: "Withdraw",
                            icon: Ban,
                            variant: "destructive" as const,
                            onClick: () => setWithdrawing(i),
                          },
                        ]
                      : []),
                  ]
          : undefined,
      }),
    [canManage, resend],
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <SearchBox
          label="Search invitations"
          placeholder="Search by name or email"
          value={input}
          onChange={(v) => {
            setInput(v);
            setPage(1);
          }}
        />
        <TabList
          activeTab={status}
          onTabChange={(v) => {
            setStatus(v as CreatorInviteStatus | "all");
            setPage(1);
          }}
          tabs={[
            { value: "all", label: "All" },
            { value: "pending", label: "Pending" },
            { value: "accepted", label: "Accepted" },
            { value: "expired", label: "Expired" },
            { value: "revoked", label: "Withdrawn" },
          ]}
        />
      </div>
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
            icon: Mail,
            title: query || status !== "all" ? "No invitations match" : "No invitations yet",
            description: "Invite a creator and their invitation shows up here.",
          }}
        />
      )}
      {withdrawing && (
        <ConfirmDestructive
          open
          onOpenChange={(o) => !o && setWithdrawing(null)}
          title={`Withdraw the invitation to ${withdrawing.name || withdrawing.email}?`}
          description="The link in their email stops working. You can send a new invitation later."
          confirmLabel="Hold to withdraw"
          pending={revoke.isPending}
          onConfirm={() =>
            revoke.mutate({ inviteId: withdrawing.id }, { onSuccess: () => setWithdrawing(null) })
          }
        />
      )}
    </div>
  );
};

/** Email (and optionally a name) of someone to invite as a creator. */
const InviteCreatorDialog = ({ onClose, onSent }: { onClose: () => void; onSent: () => void }) => {
  const invite = useInviteCreator();
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Invite a creator</DialogTitle>
          <DialogDescription>
            They get an email with a link to accept. Accepting creates their account if they don't
            have one, opens Studio, and adds 100,000 tokens to their wallet.
          </DialogDescription>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            invite.mutate(
              { email: email.trim(), name: name.trim() || undefined },
              { onSuccess: onSent },
            );
          }}
        >
          <div className="space-y-1.5">
            <Label htmlFor="creator-email">Email</Label>
            <Input
              id="creator-email"
              type="email"
              required
              autoFocus
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@example.com"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="creator-name">Name (optional)</Label>
            <Input
              id="creator-name"
              maxLength={120}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Used to greet them in the email"
            />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={invite.isPending || !email.trim()}>
              {invite.isPending ? "Sending…" : "Send invitation"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};

const Directory = () => {
  const [input, setInput] = useState("");
  const query = useDebounced(input.trim());
  const [page, setPage] = useState(1);
  const canSeeAccounts = useStaffPermission("users:accounts:view");

  const { data, isLoading } = usePlatformCreators({ query, page, pageSize: PAGE_SIZE });
  const items = data?.items ?? [];
  const { data: accountData } = usePlatformUsers({
    ids: items.map((c) => c.creatorId),
    pageSize: PAGE_SIZE,
    enabled: canSeeAccounts && items.length > 0,
  });
  const accounts = useMemo(
    () => new Map(accountData?.items.map((u) => [u.userId, u])),
    [accountData],
  );
  const total = data?.total ?? 0;
  const canSeeShare = useStaffPermission("rewards:rules:view");
  const [sharing, setSharing] = useState<{ creatorId: string; name: string } | null>(null);
  const columns = useCreatorColumns(canSeeAccounts, accounts, canSeeShare ? setSharing : undefined);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <SearchBox
          label="Search creators"
          placeholder="Search by creator name or course title"
          value={input}
          onChange={(v) => {
            setInput(v);
            setPage(1);
          }}
        />
        <ExportButton
          path="/staff/creators"
          params={{ q: query || undefined }}
          name="creators"
          disabled={!items.length}
        />
      </div>

      {isLoading ? (
        <Skeleton skeleton="table" rows={6} columns={6} />
      ) : items.length === 0 ? (
        <Notice
          icon={<PenTool className="text-muted-foreground mx-auto size-8" strokeWidth={1.5} />}
          title={query ? "No one matches" : "No creators yet"}
          body={
            query
              ? "Try part of their creator name or one of their course titles."
              : "Anyone who starts a course of their own in the studio appears here."
          }
        />
      ) : (
        <DataTable
          columns={columns}
          data={items}
          total={total}
          page={page}
          pageSize={PAGE_SIZE}
          onPageChange={setPage}
          showPageSizeChange={false}
        />
      )}

      {sharing && (
        <CreatorShareDialog
          creatorId={sharing.creatorId}
          name={sharing.name}
          onClose={() => setSharing(null)}
        />
      )}
    </div>
  );
};

const useCreatorColumns = (
  canSeeAccounts: boolean,
  accounts: Map<string, PlatformUser>,
  onShare?: (creator: { creatorId: string; name: string }) => void,
) => {
  const router = useRouter();
  return useMemo(
    () =>
      createColumns<PlatformCreator>({
        columns: [
          {
            id: "creator",
            header: "Creator",
            cell: ({ row: { original: creator } }) => {
              const account = accounts.get(creator.creatorId);
              const name = creator.displayName || account?.displayName || "Unnamed creator";
              const detail = canSeeAccounts
                ? (account?.email ?? creator.headline)
                : creator.headline;
              return (
                <div className="min-w-56">
                  <span className="text-foreground block truncate font-medium">{name}</span>
                  {detail && (
                    <span className="text-muted-foreground block truncate text-xs">{detail}</span>
                  )}
                </div>
              );
            },
          },
          {
            id: "courses",
            header: "Courses",
            cell: ({ row: { original: creator } }) =>
              creator.courses === 0 ? (
                <span className="text-muted-foreground text-xs">Profile only</span>
              ) : (
                <div className="flex flex-wrap gap-1 text-xs">
                  <Badge tone="success" appearance="soft">
                    {creator.published} published
                  </Badge>
                  {creator.inReview > 0 && (
                    <Badge tone="warning" appearance="soft">
                      {creator.inReview} in review
                    </Badge>
                  )}
                  {creator.drafts > 0 && (
                    <Badge tone="neutral" appearance="soft">
                      {creator.drafts} draft{creator.drafts === 1 ? "" : "s"}
                    </Badge>
                  )}
                </div>
              ),
          },
          {
            id: "enrollments",
            header: () => <span className="block text-right">Enrollments</span>,
            cell: ({ row: { original: creator } }) => (
              <span className="block text-right text-sm tabular-nums">
                {creator.enrolments.toLocaleString()}
              </span>
            ),
          },
          ...(canSeeAccounts
            ? [
                {
                  id: "account",
                  header: "Account",
                  cell: ({ row: { original: creator } }) => {
                    const account = accounts.get(creator.creatorId);
                    return !account ? (
                      <span className="text-muted-foreground text-xs">—</span>
                    ) : account.deactivatedAt ? (
                      <Badge tone="danger">Suspended</Badge>
                    ) : (
                      <Badge tone="success">Active</Badge>
                    );
                  },
                } satisfies Column<PlatformCreator>,
              ]
            : []),
          {
            id: "since",
            header: "Creating since",
            cell: ({ row: { original: creator } }) => (
              <span className="text-muted-foreground text-xs">
                {creator.since ? formatDate(creator.since) : "—"}
              </span>
            ),
          },
          {
            id: "lastActive",
            header: "Last active",
            cell: ({ row: { original: creator } }) => (
              <span className="text-muted-foreground text-xs">
                {formatRelative(creator.lastActiveAt)}
              </span>
            ),
          },
          ...(onShare
            ? [
                {
                  id: "share",
                  header: "Token sales",
                  cell: ({ row: { original: creator } }) => (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={(e) => {
                        // The row itself opens the creator's account.
                        e.stopPropagation();
                        onShare({
                          creatorId: creator.creatorId,
                          name:
                            creator.displayName ||
                            accounts.get(creator.creatorId)?.displayName ||
                            "this creator",
                        });
                      }}
                    >
                      Share
                    </Button>
                  ),
                } satisfies Column<PlatformCreator>,
              ]
            : []),
        ] satisfies Column<PlatformCreator>[],
        onRowClick: (row) => router.push(`/creators/${row.original.creatorId}`),
      }),
    [canSeeAccounts, accounts, router, onShare],
  );
};
