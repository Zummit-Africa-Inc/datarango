"use client";

import { PenTool } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";

import { useStaffPermission } from "@datarango/auth";
import { Badge, DataTable, PageLayout, Skeleton, createColumns, type Column } from "@datarango/ui";

import { ExportButton } from "@/components/export-button";
import {
  Notice,
  SearchBox,
  formatDate,
  formatRelative,
  useDebounced,
} from "@/components/people-ui";
import {
  usePlatformCreators,
  usePlatformUsers,
  type PlatformCreator,
  type PlatformUser,
} from "@/hooks/people";

const PAGE_SIZE = 25;

/**
 * Independent creators: people who publish their own courses (not an
 * organization's, not the platform's), or who have set up a creator profile.
 * Course numbers come from learning; the account (email, status) from
 * accounts, for staff who may see it.
 */
export default function CreatorsPage() {
  const canRead = useStaffPermission("creator:courses:view");

  return (
    <PageLayout title="Creators" subtitle="People who publish their own courses on Datarango.">
      {canRead ? (
        <Directory />
      ) : (
        <Notice
          title="You can't see creators"
          body="The creator list needs the creator:courses:view permission."
        />
      )}
    </PageLayout>
  );
}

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
  const columns = useCreatorColumns(canSeeAccounts, accounts);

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
    </div>
  );
};

const useCreatorColumns = (canSeeAccounts: boolean, accounts: Map<string, PlatformUser>) => {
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
                  <span className="text-ink block truncate font-medium">{name}</span>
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
        ] satisfies Column<PlatformCreator>[],
        // Their account page needs users:accounts:view.
        onRowClick: canSeeAccounts
          ? (row) => router.push(`/users/${row.original.creatorId}`)
          : undefined,
      }),
    [canSeeAccounts, accounts, router],
  );
};
