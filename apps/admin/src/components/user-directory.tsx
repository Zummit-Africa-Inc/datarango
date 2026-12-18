"use client";

import { Briefcase, Building2, GraduationCap, User } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import {
  Badge,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@datarango/ui";

import {
  Notice,
  Pager,
  SearchBox,
  formatDate,
  formatRelative,
  useDebounced,
} from "@/components/people-ui";
import { useLearnerCounts, type LearnerCount } from "@/hooks/metrics";
import {
  signInMethods,
  usePlatformUsers,
  type PlatformUser,
  type UserStatusFilter,
  type UserType,
} from "@/hooks/people";

const PAGE_SIZE = 25;

const STATUS_OPTIONS: { value: UserStatusFilter | "all"; label: string }[] = [
  { value: "all", label: "Everyone" },
  { value: "active", label: "Active" },
  { value: "suspended", label: "Suspended" },
  { value: "unverified", label: "Email not verified" },
];

const ADMIN_ROLES = new Set(["owner", "admin"]);

const COPY: Record<UserType, { noun: string; empty: string; emptyBody: string }> = {
  learner: {
    noun: "learners",
    empty: "No learners yet",
    emptyBody: "Accounts appear here as people sign up.",
  },
  org_admin: {
    noun: "org admins",
    empty: "No org admins yet",
    emptyBody: "Anyone who owns or administers an organization appears here.",
  },
};

/**
 * One kind of user account: learners (no owner or admin role in any org) or
 * org admins. The server does the split, so search, filters and paging all
 * apply within it.
 */
export const UserDirectory = ({ type }: { type: UserType }) => <Directory type={type} />;

const Directory = ({ type }: { type: UserType }) => {
  const [input, setInput] = useState("");
  const query = useDebounced(input.trim());
  const [status, setStatus] = useState<UserStatusFilter>("");
  const [page, setPage] = useState(1);

  const { data, isLoading } = usePlatformUsers({ query, status, type, page, pageSize: PAGE_SIZE });
  const items = data?.items ?? [];
  // Enrolment counts for this page, from learning. Needs learning to answer;
  // the column shows a dash until it does.
  const { data: learnerData } = useLearnerCounts(
    items.map((u) => u.userId),
    items.length > 0 && type === "learner",
  );
  const learners = new Map(learnerData?.learners.map((l) => [l.userId, l]));
  const total = data?.total ?? 0;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <SearchBox
          label={`Search ${COPY[type].noun}`}
          placeholder="Search by name or email"
          value={input}
          onChange={(v) => {
            setInput(v);
            setPage(1);
          }}
        />
        <Select
          value={status || "all"}
          onValueChange={(v) => {
            setStatus(v === "all" ? "" : (v as UserStatusFilter));
            setPage(1);
          }}
        >
          <SelectTrigger aria-label="Filter by status" className="w-48">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {STATUS_OPTIONS.map((o) => (
              <SelectItem key={o.value} value={o.value}>
                {o.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {isLoading ? (
        <Skeleton skeleton="table" rows={6} columns={6} />
      ) : items.length === 0 ? (
        <Notice
          icon={
            type === "learner" ? (
              <GraduationCap className="text-muted-foreground mx-auto size-8" strokeWidth={1.5} />
            ) : (
              <Briefcase className="text-muted-foreground mx-auto size-8" strokeWidth={1.5} />
            )
          }
          title={query || status ? "No one matches" : COPY[type].empty}
          body={
            query || status
              ? "Try part of their email address or name, or another filter."
              : COPY[type].emptyBody
          }
        />
      ) : (
        <div className="border-hairline bg-card overflow-x-auto rounded-xs border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="min-w-56">Name</TableHead>
                <TableHead className="min-w-48">
                  {type === "learner" ? "Organization" : "Runs"}
                </TableHead>
                <TableHead>Status</TableHead>
                {type === "learner" && <TableHead>Courses</TableHead>}
                <TableHead>Sign-in</TableHead>
                <TableHead>Joined</TableHead>
                <TableHead>Last sign-in</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((user) => (
                <UserRow
                  key={user.userId}
                  type={type}
                  user={user}
                  learner={learnerData ? (learners.get(user.userId) ?? null) : undefined}
                />
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {total > PAGE_SIZE && (
        <Pager page={page} pages={pages} total={total} onPage={setPage} noun={COPY[type].noun} />
      )}
    </div>
  );
};

const UserRow = ({
  type,
  user,
  learner,
}: {
  type: UserType;
  user: PlatformUser;
  /** Undefined while loading; null when they've never enrolled. */
  learner: LearnerCount | null | undefined;
}) => {
  // Org admins: just the orgs they run. Learners: every org they belong to.
  const activeOrgs = user.orgs.filter(
    (o) => o.active && (type === "learner" || ADMIN_ROLES.has(o.role)),
  );
  return (
    <TableRow>
      <TableCell>
        <Link href={`/users/${user.userId}`} className="block min-w-0 hover:underline">
          <span className="text-ink block truncate font-medium">{user.displayName}</span>
          <span className="text-muted-foreground block truncate text-xs">{user.email}</span>
        </Link>
      </TableCell>
      <TableCell>
        {activeOrgs.length ? (
          <div className="flex items-start gap-1.5 text-xs">
            <Building2 className="text-muted-foreground mt-0.5 size-3.5 shrink-0" />
            <span>
              {activeOrgs.slice(0, 2).map((o) => (
                <span key={o.orgId} className="block">
                  {o.name}{" "}
                  <span className="text-muted-foreground">
                    · {o.role}
                    {o.orgSuspended && " · suspended"}
                  </span>
                </span>
              ))}
              {activeOrgs.length > 2 && (
                <span className="text-muted-foreground block">+{activeOrgs.length - 2} more</span>
              )}
            </span>
          </div>
        ) : (
          <span className="text-muted-foreground flex items-center gap-1.5 text-xs">
            <User className="size-3.5" /> Individual
          </span>
        )}
      </TableCell>
      <TableCell>
        <div className="flex flex-wrap gap-1">
          {user.deactivatedAt ? (
            <Badge tone="danger">Suspended</Badge>
          ) : (
            <Badge tone="success">Active</Badge>
          )}
          {!user.emailVerified && <Badge tone="warning">Unverified</Badge>}
        </div>
      </TableCell>
      {type === "learner" && (
        <TableCell className="text-xs whitespace-nowrap">
          {learner === undefined ? (
            <span className="text-muted-foreground">—</span>
          ) : learner === null ? (
            <span className="text-muted-foreground">Not enrolled</span>
          ) : (
            <span>
              {learner.enrolments} course{learner.enrolments === 1 ? "" : "s"}
              <span className="text-muted-foreground block">{learner.completed} finished</span>
            </span>
          )}
        </TableCell>
      )}
      <TableCell className="text-muted-foreground text-xs whitespace-nowrap">
        {signInMethods(user)}
        {user.mfaEnabled && <span className="text-ink"> · 2FA</span>}
      </TableCell>
      <TableCell className="text-muted-foreground text-xs whitespace-nowrap">
        {formatDate(user.createdAt)}
      </TableCell>
      <TableCell className="text-muted-foreground text-xs whitespace-nowrap">
        {formatRelative(user.lastSignInAt)}
      </TableCell>
    </TableRow>
  );
};
