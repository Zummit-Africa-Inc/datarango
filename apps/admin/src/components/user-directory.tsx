"use client";

import { Briefcase, Building2, GraduationCap, User } from "lucide-react";
import Link from "next/link";
import { useListExport } from "@datarango/api";
import { useStaffPermission } from "@datarango/auth";
import {
  Badge,
  createColumns,
  DataTable,
  Skeleton,
  useServerList,
  UserAvatar,
} from "@datarango/ui";

import { formatDate, formatRelative } from "@/components/people-ui";
import { UserImport } from "@/components/user-import";
import { useLearnerCounts, type LearnerCount } from "@/hooks/metrics";
import {
  accountState,
  platformUserParams,
  signInMethods,
  USERS_PATH,
  usePlatformUsers,
  type PlatformUser,
  type UserStatusFilter,
  type UserType,
} from "@/hooks/people";

const PAGE_SIZE = 25;

const STATUS_OPTIONS: { value: UserStatusFilter; label: string }[] = [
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
  const list = useServerList({
    pageSize: PAGE_SIZE,
    searchPlaceholder: "Search by name or email",
    dateLabel: "Joined",
    filters: [{ key: "status", label: "Status", type: "select", options: STATUS_OPTIONS }],
  });
  const status = (list.values.status as UserStatusFilter | undefined) ?? "";
  const filters = {
    query: list.params.q,
    status,
    type,
    sort: list.params.sort,
    from: list.params.from,
    to: list.params.to,
  };
  const { data, isLoading } = usePlatformUsers({
    ...filters,
    page: list.params.page,
    pageSize: PAGE_SIZE,
  });
  const items = data?.items ?? [];
  // Enrolment counts for this page, from learning. Needs learning to answer;
  // the column shows a dash until it does.
  const { data: learnerData } = useLearnerCounts(
    items.map((u) => u.userId),
    items.length > 0 && type === "learner",
  );
  const learners = new Map(learnerData?.learners.map((l) => [l.userId, l]));
  const { exportList, exporting } = useListExport();
  // Only learners are invited from here; org admins come from their orgs.
  const canInvite = useStaffPermission("users:accounts:manage") && type === "learner";
  const filtered = !!(list.params.q || status || list.params.from || list.params.to);

  const columns = createColumns<PlatformUser>({
    columns: [
      {
        id: "name",
        header: "Name",
        cell: ({ row }) => (
          <Link
            href={`/${type === "learner" ? "learners" : "org-admins"}/${row.original.userId}`}
            className="group flex min-w-56 items-center gap-3"
          >
            <UserAvatar name={row.original.displayName} src={row.original.avatarUrl} />
            <span className="min-w-0">
              <span className="text-foreground block truncate font-medium group-hover:underline">
                {row.original.displayName}
              </span>
              <span className="text-muted-foreground block truncate text-xs">
                {row.original.email}
              </span>
            </span>
          </Link>
        ),
      },
      {
        id: "orgs",
        header: type === "learner" ? "Organization" : "Runs",
        enableSorting: false,
        cell: ({ row }) => <OrgsCell type={type} user={row.original} />,
      },
      {
        id: "status",
        header: "Status",
        enableSorting: false,
        cell: ({ row }) => (
          <div className="flex flex-wrap gap-1">
            {row.original.deactivatedAt ? (
              <Badge tone="danger">{accountState(row.original)}</Badge>
            ) : (
              <Badge tone="success">Active</Badge>
            )}
            {!row.original.emailVerified && <Badge tone="warning">Unverified</Badge>}
          </div>
        ),
      },
      ...(type === "learner"
        ? [
            {
              id: "courses",
              header: "Courses",
              enableSorting: false,
              cell: ({ row }: { row: { original: PlatformUser } }) => (
                <CoursesCell
                  learner={learnerData ? (learners.get(row.original.userId) ?? null) : undefined}
                />
              ),
            },
          ]
        : []),
      {
        id: "signIn",
        header: "Sign-in",
        enableSorting: false,
        cell: ({ row }) => (
          <span className="text-muted-foreground text-xs whitespace-nowrap">
            {signInMethods(row.original)}
            {row.original.mfaEnabled && <span className="text-foreground"> · 2FA</span>}
          </span>
        ),
      },
      {
        id: "createdAt",
        header: "Joined",
        cell: ({ row }) => (
          <span className="text-muted-foreground text-xs whitespace-nowrap">
            {formatDate(row.original.createdAt)}
          </span>
        ),
      },
      {
        id: "lastSignInAt",
        header: "Last sign-in",
        cell: ({ row }) => (
          <span className="text-muted-foreground text-xs whitespace-nowrap">
            {formatRelative(row.original.lastSignInAt)}
          </span>
        ),
      },
    ],
  });

  if (isLoading) return <Skeleton skeleton="table" rows={6} columns={6} />;

  return (
    <DataTable
      {...list.table}
      columns={columns}
      data={items}
      total={data?.total ?? 0}
      toolbar={{
        ...list.table.toolbar,
        export: true,
        import: canInvite ? { component: <UserImport /> } : false,
      }}
      onExport={() =>
        exportList(
          USERS_PATH,
          platformUserParams(filters),
          type === "learner" ? "learners" : "org-admins",
        )
      }
      exporting={exporting}
      empty={{
        icon: type === "learner" ? GraduationCap : Briefcase,
        title: filtered ? "No one matches" : COPY[type].empty,
        description: filtered
          ? "Try part of their email address or name, or another filter."
          : COPY[type].emptyBody,
      }}
    />
  );
};

const OrgsCell = ({ type, user }: { type: UserType; user: PlatformUser }) => {
  // Org admins: just the orgs they run. Learners: every org they belong to.
  const activeOrgs = user.orgs.filter(
    (o) => o.active && (type === "learner" || ADMIN_ROLES.has(o.role)),
  );
  return activeOrgs.length ? (
    <div className="flex min-w-48 items-start gap-1.5 text-xs">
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
  );
};

/** Undefined while loading; null when they've never enrolled. */
const CoursesCell = ({ learner }: { learner: LearnerCount | null | undefined }) => (
  <span className="text-xs whitespace-nowrap">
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
  </span>
);
