"use client";

import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";

import { useStaffPermission } from "@datarango/auth";
import {
  Badge,
  DataTable,
  PageLayout,
  PropertyList,
  Skeleton,
  createColumns,
  type Column,
} from "@datarango/ui";

import { Notice, formatDate, formatRelative } from "@/components/people-ui";
import { UserActions, UserHistory, UserHoldNotice } from "@/components/user-actions";
import { UserLearning, UserPayments } from "@/components/user-billing";
import { accountState, signInMethods, usePlatformUser } from "@/hooks/people";

/**
 * One user: what the account is, where it belongs, what they paid for, and
 * everything staff can do about it, each behind its own permission and with a
 * reason. Creating users, setting passwords and marking an email verified are
 * deliberately not here.
 */
export default function UserPage() {
  const { userId } = useParams<{ userId: string }>();
  const canRead = useStaffPermission("users:accounts:view");
  const router = useRouter();

  return (
    <PageLayout title="User" subtitle="Account details.">
      {/* Learners, Org Admins and Creators all open this page, so go back to
          whichever list it came from; a direct visit falls back to Learners. */}
      <button
        type="button"
        onClick={() => (window.history.length > 1 ? router.back() : router.push("/users"))}
        className="text-muted-foreground hover:text-foreground mb-4 inline-flex items-center gap-1 text-sm"
      >
        <ArrowLeft className="size-4" /> Back
      </button>
      {canRead ? (
        <UserDetail userId={userId} />
      ) : (
        <Notice title="You can't see users" body="This needs the users:accounts:view permission." />
      )}
    </PageLayout>
  );
}

const UserDetail = ({ userId }: { userId: string }) => {
  const canSeeOrgs = useStaffPermission("orgs:organizations:view");
  const { data: user, isLoading, error } = usePlatformUser(userId);

  if (isLoading) return <Skeleton skeleton="page" />;
  if (!user) {
    return <Notice title="User not found" body={error?.message ?? "No user has that id."} />;
  }

  const state = accountState(user);

  return (
    <div className="space-y-6">
      <div className="border-border bg-card flex flex-wrap items-start justify-between gap-4 rounded-xs border p-5">
        <div className="min-w-0">
          <p className="font-display text-foreground text-xl">{user.displayName}</p>
          <p className="text-muted-foreground text-sm">{user.email}</p>
          <div className="mt-2 flex flex-wrap gap-1">
            <Badge tone={state === "Active" ? "success" : "danger"}>{state}</Badge>
            {!user.emailVerified && <Badge tone="warning">Email not verified</Badge>}
            <Badge appearance="outline" tone="neutral">
              {user.kind === "organisation" ? "Organization member" : "Individual"}
            </Badge>
          </div>
        </div>
      </div>

      <UserHoldNotice user={user} />
      <UserActions user={user} />

      <section className="border-border bg-card rounded-xs border p-5">
        <h2 className="text-foreground mb-2 text-sm font-medium">Account</h2>
        <PropertyList
          items={[
            { label: "Joined", value: formatDate(user.createdAt) },
            { label: "Last sign-in", value: formatRelative(user.lastSignInAt) },
            { label: "Signs in with", value: signInMethods(user) },
            { label: "Two-factor", value: user.mfaEnabled ? "On" : "Off" },
            { label: "User id", value: <span className="font-mono text-xs">{user.userId}</span> },
          ]}
        />
      </section>

      {!user.deletedAt && <UserLearning userId={user.userId} name={user.displayName} />}
      <UserPayments userId={user.userId} name={user.displayName} />

      <section className="space-y-2">
        <h2 className="text-foreground text-sm font-medium">Organizations</h2>
        <DataTable
          columns={orgColumns(canSeeOrgs)}
          data={user.orgs}
          total={user.orgs.length}
          pageSize={Math.max(user.orgs.length, 1)}
          onPageChange={() => undefined}
          showPageSizeChange={false}
          empty={{ title: "Not a member of any organization." }}
        />
      </section>

      <UserHistory user={user} />
    </div>
  );
};

type UserOrg = NonNullable<ReturnType<typeof usePlatformUser>["data"]>["orgs"][number];

const orgColumns = (linkable: boolean) =>
  createColumns<UserOrg>({
    columns: [
      {
        id: "name",
        header: "Organization",
        cell: ({ row }) =>
          linkable ? (
            <Link
              href={`/organizations/${row.original.orgId}`}
              className="text-foreground font-medium hover:underline"
            >
              {row.original.name}
            </Link>
          ) : (
            <span className="text-foreground font-medium">{row.original.name}</span>
          ),
      },
      {
        id: "role",
        header: "Role",
        cell: ({ row }) => <span className="text-muted-foreground">{row.original.role}</span>,
      },
      {
        id: "status",
        header: "Status",
        cell: ({ row }) => (
          <div className="flex flex-wrap gap-1">
            {row.original.active ? (
              <Badge tone="success">Member</Badge>
            ) : (
              <Badge tone="neutral">Removed</Badge>
            )}
            {row.original.orgSuspended && <Badge tone="danger">Org suspended</Badge>}
          </div>
        ),
      },
    ] satisfies Column<UserOrg>[],
  });
