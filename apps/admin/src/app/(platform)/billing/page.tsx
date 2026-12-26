"use client";

import { Wallet } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";

import { useStaffPermission } from "@datarango/auth";
import {
  Badge,
  Button,
  PageLayout,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Skeleton,
  DataTable,
  createColumns,
  subscriptionStatusTone,
  type Column,
} from "@datarango/ui";

import { ExportButton } from "@/components/export-button";
import { Notice, formatDate } from "@/components/people-ui";
import {
  SUBSCRIPTION_STATUS_LABEL,
  formatMoney,
  usePlatformOrgs,
  useStaffSubscriptions,
  type PlanAudience,
  type StaffSubscription,
  type SubscriptionStatus,
} from "@/hooks/operations";
import { usePlatformUsers } from "@/hooks/people";

const PAGE_SIZE = 25;

/** Every subscription on Datarango, organisations' and individuals'. */
export default function BillingPage() {
  const canView = useStaffPermission("billing:organization:view");

  return (
    <PageLayout
      title="Billing Operations"
      subtitle="Every subscription, newest first. Open an organization's to change its plan or price."
    >
      {canView ? (
        <Subscriptions />
      ) : (
        <Notice
          title="You can't see billing"
          body="This needs the billing:organization:view permission."
        />
      )}
    </PageLayout>
  );
}

const Subscriptions = () => {
  const canSeeOrgs = useStaffPermission("orgs:organizations:view");
  const canSeeUsers = useStaffPermission("users:accounts:view");
  const [audience, setAudience] = useState<PlanAudience | "">("");
  const [status, setStatus] = useState<SubscriptionStatus | "">("");
  const [page, setPage] = useState(1);
  const { data, isLoading } = useStaffSubscriptions({
    audience,
    status,
    page,
    pageSize: PAGE_SIZE,
  });
  const items = data?.items ?? [];
  const total = data?.total ?? 0;

  // Names for the rows on this page, from the directories this person may read.
  const orgIds = [...new Set(items.flatMap((s) => (s.orgId ? [s.orgId] : [])))];
  const userIds = [...new Set(items.flatMap((s) => (s.userId && !s.orgId ? [s.userId] : [])))];
  const { data: orgs } = usePlatformOrgs({
    ids: orgIds,
    pageSize: 100,
    enabled: canSeeOrgs && orgIds.length > 0,
  });
  const { data: users } = usePlatformUsers({
    ids: userIds,
    pageSize: 100,
    enabled: canSeeUsers && userIds.length > 0,
  });
  const router = useRouter();
  const columns = useMemo(() => {
    const orgName = new Map(orgs?.items.map((o) => [o.id, o.name]));
    const userName = new Map(users?.items.map((u) => [u.userId, u.displayName]));
    return createColumns<StaffSubscription>({
      columns: [
        {
          id: "customer",
          header: "Customer",
          cell: ({ row: { original: sub } }) => {
            const isOrg = !!sub.orgId;
            const name = sub.orgId
              ? orgName.get(sub.orgId)
              : sub.userId
                ? userName.get(sub.userId)
                : undefined;
            return (
              <div className="min-w-48">
                <span className="text-foreground block font-medium">
                  {name ?? (isOrg ? "Organization" : "Individual")}
                </span>
                <span className="text-muted-foreground block text-xs">
                  {isOrg ? "Organization" : "Individual"}
                </span>
              </div>
            );
          },
        },
        {
          id: "plan",
          header: "Plan",
          cell: ({ row: { original: sub } }) => (
            <div className="min-w-40">
              <span className="text-foreground block text-sm">{sub.planName}</span>
              <span className="text-muted-foreground block font-mono text-xs">{sub.planCode}</span>
            </div>
          ),
        },
        {
          id: "status",
          header: "Status",
          cell: ({ row: { original: sub } }) => (
            <div className="flex flex-wrap gap-1">
              <Badge tone={subscriptionStatusTone(sub.status)}>
                {SUBSCRIPTION_STATUS_LABEL[sub.status]}
              </Badge>
              {sub.cancelAtPeriodEnd && <Badge tone="warning">Cancelling</Badge>}
            </div>
          ),
        },
        {
          id: "seats",
          header: "Seats",
          cell: ({ row: { original: sub } }) => (
            <span className="mono-data text-sm">
              {sub.orgId ? `${sub.consumedSeats} / ${sub.licensedSeats}` : "—"}
            </span>
          ),
        },
        {
          id: "price",
          header: "Price",
          cell: ({ row: { original: sub } }) => (
            <span className="text-sm">
              <span className="mono-data">{formatMoney(sub.unitAmountMinor, sub.currency)}</span>
              <span className="text-muted-foreground">
                {sub.orgId ? " /seat" : ""} /{sub.interval === "yearly" ? "yr" : "mo"}
              </span>
              {sub.priceSource === "override" && (
                <Badge tone="primary" className="ml-1">
                  Negotiated
                </Badge>
              )}
            </span>
          ),
        },
        {
          id: "started",
          header: "Started",
          cell: ({ row: { original: sub } }) => (
            <span className="text-muted-foreground text-xs">{formatDate(sub.startedAt)}</span>
          ),
        },
        {
          id: "period",
          header: "Current period",
          cell: ({ row: { original: sub } }) => (
            <span className="text-muted-foreground text-xs">
              {formatDate(sub.currentPeriodStart)} – {formatDate(sub.currentPeriodEnd)}
            </span>
          ),
        },
        {
          id: "renews",
          header: "Renews / ends",
          cell: ({ row: { original: sub } }) =>
            sub.status === "cancelled" ? (
              <span className="text-muted-foreground text-xs">Ended</span>
            ) : (
              <span className="text-xs">
                <span className="text-muted-foreground">
                  {sub.cancelAtPeriodEnd ? "Ends " : "Renews "}
                </span>
                {formatDate(sub.currentPeriodEnd)}
              </span>
            ),
        },
      ] satisfies Column<StaffSubscription>[],
      // An org opens its billing page; a person opens their account if you may see it.
      onRowClick: (row) => {
        const sub = row.original;
        if (sub.orgId) router.push(`/billing/${sub.orgId}`);
        else if (canSeeUsers && sub.userId) router.push(`/users/${sub.userId}`);
      },
    });
  }, [orgs, users, canSeeUsers, router]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          <Select
            value={audience || "all"}
            onValueChange={(v) => {
              setAudience(v === "all" ? "" : (v as PlanAudience));
              setPage(1);
            }}
          >
            <SelectTrigger aria-label="Customer type" className="w-44">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All customers</SelectItem>
              <SelectItem value="business">Organizations</SelectItem>
              <SelectItem value="consumer">Individuals</SelectItem>
            </SelectContent>
          </Select>
          <Select
            value={status || "all"}
            onValueChange={(v) => {
              setStatus(v === "all" ? "" : (v as SubscriptionStatus));
              setPage(1);
            }}
          >
            <SelectTrigger aria-label="Status" className="w-40">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Any status</SelectItem>
              {(Object.keys(SUBSCRIPTION_STATUS_LABEL) as SubscriptionStatus[]).map((s) => (
                <SelectItem key={s} value={s}>
                  {SUBSCRIPTION_STATUS_LABEL[s]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="flex items-center gap-2">
          <ExportButton
            path="/staff/billing/subscriptions"
            params={{ audience: audience || undefined, status: status || undefined }}
            name="subscriptions"
            disabled={!items.length}
          />
          <Button asChild size="sm" variant="secondary">
            <Link href="/billing/plans">Plans and pricing</Link>
          </Button>
          <Button asChild size="sm" variant="secondary">
            <Link href="/billing/student-domains">Student domains</Link>
          </Button>
        </div>
      </div>

      {isLoading ? (
        <Skeleton skeleton="table" rows={8} columns={8} />
      ) : items.length === 0 ? (
        <Notice
          icon={<Wallet className="text-muted-foreground mx-auto size-8" strokeWidth={1.5} />}
          title="No subscriptions"
          body={audience || status ? "Nothing matches these filters." : "None have started yet."}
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
