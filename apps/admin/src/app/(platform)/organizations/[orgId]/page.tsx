"use client";

import { useParams, useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import Link from "next/link";
import {
  Bot,
  BookOpen,
  Coins,
  Building2,
  CreditCard,
  KeyRound,
  LayoutDashboard,
  MailPlus,
  Pencil,
  Settings,
  Shield,
  Users,
  Wallet,
} from "lucide-react";

import { DetailPage, InfoCard, RecordHeader, RecordMedia, humanize } from "@/components/detail-ui";
import { OrgOverview, OrgSettings, OrgSignIn, OrgStateBadge } from "@/components/org-overview";
import { COURSE_STATUS_LABEL, useStaffCourses, type StaffCourse } from "@/hooks/courses";
import { COURSE_TONE } from "@/components/person/person-tables";
import { OrgWalletCard } from "@/components/org-wallet-card";
import { Notice, formatDate } from "@/components/people-ui";
import { DeleteOrgDialog } from "@/components/org-deletion";
import { useStaffPermission } from "@datarango/auth";
import { OrgAiCard } from "@/components/org-ai-card";
import { countryName } from "@/components/org-form";
import {
  Badge,
  Button,
  ConfirmDestructive,
  DetailTabs,
  PropertyList,
  Skeleton,
  SubTabs,
  DataTable,
  createColumns,
  useClientPage,
  type Column,
} from "@datarango/ui";
import {
  orgState,
  useCancelOrgDeletion,
  usePlatformOrg,
  useSetOrgSuspended,
  type PlatformOrgDetail,
  type PlatformOrgMember,
} from "@/hooks/operations";

/** One organization: who it is, its people, what it set up, and its state. */
export default function OrganizationPage() {
  const { orgId } = useParams<{ orgId: string }>();
  const canView = useStaffPermission("orgs:organizations:view");
  const { data } = usePlatformOrg(orgId, canView);

  return (
    <DetailPage parent={{ label: "Organizations", href: "/organizations" }} name={data?.org.name}>
      {canView ? (
        <OrgDetail orgId={orgId} />
      ) : (
        <Notice
          title="You can't see organizations"
          body="This needs the orgs:organizations:view permission."
        />
      )}
    </DetailPage>
  );
}

const OrgDetail = ({ orgId }: { orgId: string }) => {
  const canManage = useStaffPermission("orgs:organizations:manage");
  const canEdit = useStaffPermission("orgs:organizations:create");
  const canSeeBilling = useStaffPermission("billing:organization:view");
  const canSeeUsers = useStaffPermission("users:accounts:view");
  const canDelete = useStaffPermission("orgs:organizations:delete");
  const canSeeCourses = useStaffPermission("learning:courses:view");
  const canSeeWallet = useStaffPermission("wallet:organizations:view");
  const canSeeAi = useStaffPermission("ai:organizations:view");
  const { data, isLoading, error } = usePlatformOrg(orgId);
  const setSuspended = useSetOrgSuspended();
  const cancelDeletion = useCancelOrgDeletion();
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);

  if (isLoading) return <Skeleton skeleton="page" />;
  if (!data) {
    return <Notice title="Organization not found" body={error?.message ?? "No org has that id."} />;
  }

  const { org, members } = data;
  const state = orgState(org);
  const suspended = !!org.suspendedAt;

  const open = state === "active" || state === "suspended";
  const canModerate = (canManage || canDelete) && open;

  return (
    <div className="space-y-6">
      <RecordHeader
        media={<RecordMedia src={data.settings?.logoUrl} icon={Building2} />}
        title={org.name}
        subtitle={
          [org.profile.industry, countryName(org.profile.country)].filter(Boolean).join(", ") ||
          undefined
        }
        badges={<OrgStateBadge org={org} />}
        actions={
          <>
            {canEdit && state !== "deleted" && (
              <Button asChild size="sm" variant="outline">
                <Link href={`/organizations/${org.id}/edit`}>
                  <Pencil /> Edit details
                </Link>
              </Button>
            )}
            {canSeeBilling && (
              <Button asChild size="sm" variant="outline">
                <Link href={`/billing/${org.id}`}>
                  <CreditCard /> Billing
                </Link>
              </Button>
            )}
          </>
        }
      />

      {state === "deleting" && (
        <div
          role="status"
          className="border-danger/40 bg-danger-soft flex flex-wrap items-center justify-between gap-3 rounded-xs border p-4"
        >
          <div>
            <p className="text-foreground text-sm font-medium">
              Deletion scheduled for {formatDate(org.deletionScheduledFor)}
            </p>
            <p className="text-muted-foreground text-sm">
              The organization stays suspended until then. Members keep their own accounts.
            </p>
          </div>
          {canDelete && (
            <Button
              variant="secondary"
              disabled={cancelDeletion.isPending}
              onClick={() => cancelDeletion.mutate({ orgId: org.id })}
            >
              Cancel deletion
            </Button>
          )}
        </div>
      )}

      {state === "deleted" && (
        <div role="status" className="border-border bg-card rounded-xs border p-4">
          <p className="text-foreground text-sm font-medium">
            Deleted on {formatDate(org.deletedAt)}
          </p>
          <p className="text-muted-foreground text-sm">
            Its memberships ended and its settings were removed. Invoices, payments and the wallet
            ledger are kept.
          </p>
        </div>
      )}

      <DetailTabs
        tabs={[
          {
            value: "overview",
            label: "Overview",
            icon: LayoutDashboard,
            content: <OrgOverview org={org} pendingInvites={data.invites?.length} />,
          },
          {
            value: "members",
            label: "Members",
            icon: Users,
            count: org.memberCount,
            content: (
              <InfoCard title="Members" icon={Users}>
                <MemberTable members={members} canSeeUsers={canSeeUsers} />
              </InfoCard>
            ),
          },
          {
            value: "invites",
            label: "Invites",
            icon: MailPlus,
            count: data.invites?.length,
            hidden: !data.invites,
            content: (
              <InfoCard title="Waiting to be accepted" icon={MailPlus}>
                <InviteTable invites={data.invites ?? []} />
              </InfoCard>
            ),
          },
          {
            value: "courses",
            label: "Courses",
            icon: BookOpen,
            hidden: !canSeeCourses,
            content: <OrgCourses orgId={org.id} />,
          },
          {
            value: "wallet",
            label: "Wallet and AI",
            icon: Wallet,
            hidden: !canSeeWallet && !canSeeAi,
            content: (
              <SubTabs
                tabs={[
                  {
                    value: "tokens",
                    label: "Token wallet",
                    icon: Coins,
                    hidden: !canSeeWallet,
                    content: <OrgWalletCard orgId={org.id} />,
                  },
                  {
                    value: "ai",
                    label: "AI",
                    icon: Bot,
                    hidden: !canSeeAi,
                    content: <OrgAiCard orgId={org.id} />,
                  },
                ]}
              />
            ),
          },
          {
            value: "settings",
            label: "Settings",
            icon: Settings,
            hidden: !data.settings,
            content: data.settings && <OrgSettings settings={data.settings} />,
          },
          {
            value: "sign-in",
            label: "Sign-in",
            icon: KeyRound,
            hidden: !data.domains,
            content: <OrgSignIn detail={data} />,
          },
          {
            value: "moderation",
            label: "Moderation",
            icon: Shield,
            alert: state === "suspended" || state === "deleting",
            content: (
              <InfoCard title="Access" icon={Shield}>
                <PropertyList
                  items={[
                    { label: "Status", value: <OrgStateBadge org={org} /> },
                    {
                      label: "Suspended",
                      value: org.suspendedAt ? formatDate(org.suspendedAt) : "No",
                    },
                    {
                      label: "Deletion",
                      value: org.deletedAt
                        ? `Deleted ${formatDate(org.deletedAt)}`
                        : org.deletionScheduledFor
                          ? `Due ${formatDate(org.deletionScheduledFor)}`
                          : "Not scheduled",
                    },
                  ]}
                />
                {canModerate && (
                  <div className="mt-4 flex flex-wrap gap-2">
                    {canManage && (
                      <Button
                        size="sm"
                        variant={suspended ? "secondary" : "destructive"}
                        disabled={setSuspended.isPending}
                        onClick={() =>
                          suspended
                            ? setSuspended.mutate({ orgId, suspended: false })
                            : setConfirming(true)
                        }
                      >
                        {suspended ? "Restore organization" : "Suspend organization"}
                      </Button>
                    )}
                    {canDelete && (
                      <Button size="sm" variant="destructive" onClick={() => setDeleting(true)}>
                        Delete organization
                      </Button>
                    )}
                  </div>
                )}
              </InfoCard>
            ),
          },
        ]}
      />

      {deleting && (
        <DeleteOrgDialog
          org={org}
          graceDays={data.deletionGraceDays}
          onClose={() => setDeleting(false)}
        />
      )}

      {confirming && (
        <ConfirmDestructive
          open
          onOpenChange={(open) => !open && setConfirming(false)}
          title={`Suspend ${org.name}?`}
          description={`Members whose sign-in is managed by ${org.name} are blocked until it's restored. Owners and admins can still sign in to sort out billing. A later billing event (a payment, say) can lift the suspension.`}
          confirmLabel="Hold to suspend"
          pending={setSuspended.isPending}
          onConfirm={() =>
            setSuspended.mutate(
              { orgId, suspended: true },
              { onSuccess: () => setConfirming(false) },
            )
          }
        />
      )}
    </div>
  );
};

const MemberTable = ({
  members,
  canSeeUsers,
}: {
  members: PlatformOrgMember[];
  canSeeUsers: boolean;
}) => {
  const router = useRouter();
  const paged = useClientPage(members);
  const columns = useMemo(
    () =>
      createColumns<PlatformOrgMember>({
        columns: [
          {
            id: "person",
            header: "Person",
            cell: ({ row: { original: m } }) => (
              <div className="min-w-56">
                <span className="text-foreground block">{m.displayName ?? "Unknown user"}</span>
                {canSeeUsers && (
                  <span className="text-muted-foreground block text-xs">{m.email}</span>
                )}
              </div>
            ),
          },
          {
            id: "role",
            header: "Role",
            cell: ({ row: { original: m } }) => (
              <span className="text-sm capitalize">{m.role}</span>
            ),
          },
          {
            id: "joined",
            header: "Joined",
            cell: ({ row: { original: m } }) => (
              <span className="text-muted-foreground text-xs">{formatDate(m.joinedAt)}</span>
            ),
          },
          {
            id: "status",
            header: "Status",
            cell: ({ row: { original: m } }) =>
              m.deactivatedAt ? (
                <Badge tone="neutral">Removed</Badge>
              ) : (
                <Badge tone="success">Active</Badge>
              ),
          },
        ] satisfies Column<PlatformOrgMember>[],
        // Their account page needs users:accounts:view.
        onRowClick: canSeeUsers
          ? ({ original: m }) =>
              router.push(
                `/${!m.deactivatedAt && (m.role === "owner" || m.role === "admin") ? "org-admins" : "learners"}/${m.userId}`,
              )
          : undefined,
      }),
    [canSeeUsers, router],
  );
  return <DataTable columns={columns} data={paged.rows} {...paged.table} />;
};

type Invite = NonNullable<PlatformOrgDetail["invites"]>[number];

const InviteTable = ({ invites }: { invites: Invite[] }) => {
  const paged = useClientPage(invites);
  const columns = useMemo(
    () =>
      createColumns<Invite>({
        columns: [
          {
            id: "email",
            header: "Email",
            cell: ({ row }) => <span className="text-foreground">{row.original.email}</span>,
          },
          {
            id: "role",
            header: "Joins as",
            cell: ({ row }) => <span className="text-sm">{humanize(row.original.role)}</span>,
          },
          {
            id: "sent",
            header: "Sent",
            cell: ({ row }) => (
              <span className="text-muted-foreground text-xs">
                {formatDate(row.original.createdAt)}
              </span>
            ),
          },
          {
            id: "expires",
            header: "Expires",
            cell: ({ row }) =>
              new Date(row.original.expiresAt) < new Date() ? (
                <Badge tone="neutral">Expired</Badge>
              ) : (
                <span className="text-muted-foreground text-xs">
                  {formatDate(row.original.expiresAt)}
                </span>
              ),
          },
        ] satisfies Column<Invite>[],
      }),
    [],
  );
  return (
    <DataTable
      columns={columns}
      data={paged.rows}
      {...paged.table}
      empty={{ title: "No invites waiting." }}
    />
  );
};

const COURSE_PAGE_SIZE = 10;

/** The courses the organization made for its own members. */
const OrgCourses = ({ orgId }: { orgId: string }) => {
  const router = useRouter();
  const [page, setPage] = useState(1);
  const { data, isLoading } = useStaffCourses({ orgId, page, pageSize: COURSE_PAGE_SIZE });
  const columns = useMemo(
    () =>
      createColumns<StaffCourse>({
        columns: [
          {
            id: "title",
            header: "Course",
            cell: ({ row }) => (
              <span className="text-foreground block min-w-48 font-medium whitespace-normal">
                {row.original.title}
              </span>
            ),
          },
          {
            id: "status",
            header: "Status",
            cell: ({ row }) => (
              <Badge tone={COURSE_TONE[row.original.status]}>
                {COURSE_STATUS_LABEL[row.original.status]}
              </Badge>
            ),
          },
          {
            id: "created",
            header: "Created",
            cell: ({ row }) => (
              <span className="text-muted-foreground text-xs">
                {formatDate(row.original.createdAt)}
              </span>
            ),
          },
          {
            id: "updated",
            header: "Last changed",
            cell: ({ row }) => (
              <span className="text-muted-foreground text-xs">
                {formatDate(row.original.updatedAt)}
              </span>
            ),
          },
        ] satisfies Column<StaffCourse>[],
        onRowClick: (row) => router.push(`/courses/${row.original.id}`),
      }),
    [router],
  );
  return (
    <InfoCard title="Their own courses" icon={BookOpen}>
      {isLoading ? (
        <Skeleton skeleton="table" rows={4} columns={4} />
      ) : (
        <DataTable
          columns={columns}
          data={data?.items ?? []}
          total={data?.total ?? 0}
          page={page}
          pageSize={COURSE_PAGE_SIZE}
          onPageChange={setPage}
          showPageSizeChange={false}
          empty={{ title: data ? "They haven't made a course." : "Their courses didn't load." }}
        />
      )}
    </InfoCard>
  );
};
