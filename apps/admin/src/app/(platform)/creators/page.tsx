"use client";

import { PenTool } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { useStaffPermission } from "@datarango/auth";
import {
  Badge,
  PageLayout,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@datarango/ui";

import { ExportButton } from "@/components/export-button";
import {
  Notice,
  Pager,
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
  const accounts = new Map(accountData?.items.map((u) => [u.userId, u]));
  const total = data?.total ?? 0;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));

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
        <div className="border-hairline bg-card overflow-x-auto rounded-xs border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="min-w-56">Creator</TableHead>
                <TableHead>Courses</TableHead>
                <TableHead className="text-right">Enrollments</TableHead>
                {canSeeAccounts && <TableHead>Account</TableHead>}
                <TableHead>Creating since</TableHead>
                <TableHead>Last active</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((creator) => (
                <CreatorRow
                  key={creator.creatorId}
                  creator={creator}
                  account={canSeeAccounts ? (accounts.get(creator.creatorId) ?? null) : undefined}
                />
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {total > PAGE_SIZE && (
        <Pager page={page} pages={pages} total={total} onPage={setPage} noun="creator" />
      )}
    </div>
  );
};

const CreatorRow = ({
  creator,
  account,
}: {
  creator: PlatformCreator;
  /** Undefined when the viewer can't see accounts; null while loading or if it's gone. */
  account: PlatformUser | null | undefined;
}) => {
  const name = creator.displayName || account?.displayName || "Unnamed creator";
  return (
    <TableRow>
      <TableCell>
        {account !== undefined ? (
          <Link href={`/users/${creator.creatorId}`} className="block min-w-0 hover:underline">
            <span className="text-ink block truncate font-medium">{name}</span>
            <span className="text-muted-foreground block truncate text-xs">
              {account?.email ?? creator.headline ?? ""}
            </span>
          </Link>
        ) : (
          <div className="min-w-0">
            <span className="text-ink block truncate font-medium">{name}</span>
            {creator.headline && (
              <span className="text-muted-foreground block truncate text-xs">
                {creator.headline}
              </span>
            )}
          </div>
        )}
      </TableCell>
      <TableCell className="text-xs whitespace-nowrap">
        {creator.courses === 0 ? (
          <span className="text-muted-foreground">Profile only</span>
        ) : (
          <div className="flex flex-wrap gap-1">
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
        )}
      </TableCell>
      <TableCell className="text-right text-sm tabular-nums">
        {creator.enrolments.toLocaleString()}
      </TableCell>
      {account !== undefined && (
        <TableCell>
          {account === null ? (
            <span className="text-muted-foreground text-xs">—</span>
          ) : account.deactivatedAt ? (
            <Badge tone="danger">Suspended</Badge>
          ) : (
            <Badge tone="success">Active</Badge>
          )}
        </TableCell>
      )}
      <TableCell className="text-muted-foreground text-xs whitespace-nowrap">
        {creator.since ? formatDate(creator.since) : "—"}
      </TableCell>
      <TableCell className="text-muted-foreground text-xs whitespace-nowrap">
        {formatRelative(creator.lastActiveAt)}
      </TableCell>
    </TableRow>
  );
};
