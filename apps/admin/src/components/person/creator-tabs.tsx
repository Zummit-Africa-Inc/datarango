"use client";

import { BarChart3, BookOpen, Landmark, MessageSquare, Users, Wallet } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";

import { useStaffPermission } from "@datarango/auth";
import {
  Badge,
  Button,
  createColumns,
  DataTable,
  openTab,
  ProgressBar,
  PropertyList,
  Skeleton,
  SubTabs,
  useClientPage,
  type Column,
} from "@datarango/ui";

import { CreatorShareDialog } from "@/components/creator-share-dialog";
import { InfoCard, Muted, StatStrip, humanize } from "@/components/detail-ui";
import { countryName } from "@/components/org-form";
import { formatDate } from "@/components/people-ui";
import { COURSE_TONE, CreatorCourseTable } from "@/components/person/person-tables";
import { COURSE_STATUS_LABEL, type CourseStatus } from "@/hooks/courses";
import { formatMoney } from "@/hooks/operations";
import { useCreatorMoney, type CreatorDetail, type CreatorMoney } from "@/hooks/person-detail";
import { useCreatorShare } from "@/hooks/rewards";

const percentOf = (part: number, whole: number) =>
  whole > 0 ? Math.round((part / whole) * 100) : 0;

const STATUSES: CourseStatus[] = ["published", "review", "draft", "archived"];

/** A creator at a glance: reach, what is popular, and where each course stands. */
export const CreatorOverview = ({ creator }: { creator: CreatorDetail }) => {
  const canSeeCourses = useStaffPermission("learning:courses:view");
  const { courses } = creator;
  const learners = courses.reduce((n, c) => n + c.enrolments, 0);
  const completed = courses.reduce((n, c) => n + c.completed, 0);
  const popular = courses
    .filter((c) => c.enrolments > 0)
    .sort((a, b) => b.enrolments - a.enrolments)
    .slice(0, 5);

  return (
    <>
      <StatStrip
        stats={[
          { label: "Followers", value: creator.followers.toLocaleString() },
          { label: "Enrolments", value: learners.toLocaleString() },
          {
            label: "Published courses",
            value: courses.filter((c) => c.status === "published").length,
            hint: `${courses.length} in total`,
          },
          {
            label: "Completion rate",
            value: learners > 0 ? `${percentOf(completed, learners)}%` : "—",
            hint: learners > 0 ? `${completed.toLocaleString()} finished` : undefined,
          },
        ]}
      />
      <div className="grid gap-6 lg:grid-cols-3">
        <InfoCard title="Latest courses" icon={BookOpen} onOpen={() => openTab("courses")}>
          {courses.length ? (
            <ul className="divide-border divide-y text-sm">
              {courses.slice(0, 5).map((c) => (
                <li key={c.id} className="flex items-center justify-between gap-3 py-2.5">
                  <div className="min-w-0">
                    {canSeeCourses ? (
                      <Link
                        href={`/courses/${c.id}`}
                        className="text-foreground block truncate font-medium hover:underline"
                      >
                        {c.title}
                      </Link>
                    ) : (
                      <span className="text-foreground block truncate font-medium">{c.title}</span>
                    )}
                    <span className="text-muted-foreground text-xs">
                      Changed {formatDate(c.updatedAt)}
                    </span>
                  </div>
                  <Badge tone={COURSE_TONE[c.status]}>{COURSE_STATUS_LABEL[c.status]}</Badge>
                </li>
              ))}
            </ul>
          ) : (
            <Muted>No courses yet.</Muted>
          )}
        </InfoCard>
        <InfoCard title="Most enrolled" icon={Users} onOpen={() => openTab("courses")}>
          {popular.length ? (
            <ul className="space-y-3.5 text-sm">
              {popular.map((c) => (
                <li key={c.id}>
                  <div className="mb-1 flex justify-between gap-3">
                    <span className="text-foreground truncate">{c.title}</span>
                    <span className="text-muted-foreground shrink-0 tabular-nums">
                      {c.enrolments.toLocaleString()}
                    </span>
                  </div>
                  <ProgressBar
                    value={percentOf(c.enrolments, learners)}
                    label={`${c.title}: share of enrolments`}
                  />
                </li>
              ))}
            </ul>
          ) : (
            <Muted>Nobody has enrolled yet.</Muted>
          )}
        </InfoCard>
        <InfoCard title="Where courses stand" icon={BarChart3}>
          {courses.length ? (
            <ul className="space-y-3.5 text-sm">
              {STATUSES.map((status) => {
                const count = courses.filter((c) => c.status === status).length;
                return (
                  <li key={status}>
                    <div className="mb-1 flex justify-between">
                      <span className="text-foreground">{COURSE_STATUS_LABEL[status]}</span>
                      <span className="text-muted-foreground tabular-nums">{count}</span>
                    </div>
                    <ProgressBar
                      value={percentOf(count, courses.length)}
                      label={`${COURSE_STATUS_LABEL[status]} courses`}
                    />
                  </li>
                );
              })}
            </ul>
          ) : (
            <Muted>No courses yet.</Muted>
          )}
        </InfoCard>
      </div>
    </>
  );
};

export const CreatorCoursesTab = ({ creator }: { creator: CreatorDetail }) => {
  const canSeeCourses = useStaffPermission("learning:courses:view");
  return (
    <InfoCard title="Courses" icon={BookOpen}>
      <CreatorCourseTable courses={creator.courses} linkCourses={canSeeCourses} />
    </InfoCard>
  );
};

const AUDIENCE: Record<string, string> = {
  everyone: "Everyone signed in",
  enrolled: "Enrolled learners",
  off: "Nobody",
};

/** Their public creator page, and the rules they set for comments. */
export const CreatorPageTab = ({ creator }: { creator: CreatorDetail }) => {
  const p = creator.profile;
  const c = creator.comments;
  const link = (href: string | null) =>
    href && (
      <a href={href} target="_blank" rel="noopener noreferrer" className="truncate hover:underline">
        {href.replace(/^https?:\/\/(www\.)?/i, "")}
      </a>
    );
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <InfoCard title="Public page">
        {p ? (
          <PropertyList
            items={[
              { label: "Name", value: p.displayName },
              { label: "Headline", value: p.headline },
              { label: "Location", value: p.location },
              { label: "Website", value: link(p.websiteUrl) },
              { label: "X", value: link(p.twitterUrl) },
              { label: "LinkedIn", value: link(p.linkedInUrl) },
              { label: "GitHub", value: link(p.githubUrl) },
              { label: "YouTube", value: link(p.youtubeUrl) },
              {
                label: "About",
                value: p.bio && <span className="py-2 whitespace-pre-line">{p.bio}</span>,
              },
              { label: "Set up", value: formatDate(p.createdAt) },
              { label: "Last changed", value: p.updatedAt && formatDate(p.updatedAt) },
            ]}
          />
        ) : (
          <Muted>They haven&apos;t set up a creator page.</Muted>
        )}
      </InfoCard>
      <InfoCard title="Comments and reviews" icon={MessageSquare} className="self-start">
        <PropertyList
          items={[
            { label: "Who can comment", value: AUDIENCE[c?.commentAudience ?? "enrolled"] },
            { label: "Reviews", value: (c?.allowReviews ?? true) ? "Allowed" : "Off" },
            {
              label: "First comments",
              value: c?.holdFirstComments ? "Wait for approval" : "Shown straight away",
            },
            {
              label: "Blocked words",
              value: c?.blockedWords.length ? c.blockedWords.join(", ") : "None",
            },
            { label: "Blocked people", value: creator.blockedPeople.toLocaleString() },
          ]}
        />
      </InfoCard>
    </div>
  );
};

/* -------------------------------- earnings -------------------------------- */

type Payout = CreatorMoney["payouts"][number];

const PAYOUT_TONE = {
  requested: "warning",
  sending: "warning",
  paid: "success",
  rejected: "danger",
  cancelled: "neutral",
  failed: "danger",
} as const;

const PayoutTable = ({ payouts }: { payouts: Payout[] }) => {
  const paged = useClientPage(payouts, 10);
  const columns = useMemo(
    () =>
      createColumns<Payout>({
        columns: [
          {
            id: "amount",
            header: "Amount",
            cell: ({ row: { original: p } }) => (
              <span className="text-foreground font-medium tabular-nums">
                {formatMoney(p.amountMinor, p.currency)}
              </span>
            ),
          },
          {
            id: "status",
            header: "Status",
            cell: ({ row: { original: p } }) => (
              <div>
                <Badge tone={PAYOUT_TONE[p.status]}>{humanize(p.status)}</Badge>
                {p.note && (
                  <span className="text-muted-foreground mt-1 block max-w-64 text-xs whitespace-normal">
                    {p.note}
                  </span>
                )}
              </div>
            ),
          },
          {
            id: "bank",
            header: "Paid into",
            cell: ({ row: { original: p } }) => (
              <span className="text-muted-foreground text-xs">
                {p.bankName}, ending {p.accountEnding}
              </span>
            ),
          },
          {
            id: "reference",
            header: "Reference",
            cell: ({ row }) => (
              <span className="mono-data text-xs">{row.original.reference ?? "—"}</span>
            ),
          },
          {
            id: "requested",
            header: "Requested",
            cell: ({ row }) => (
              <span className="text-muted-foreground text-xs">
                {formatDate(row.original.requestedAt)}
              </span>
            ),
          },
          {
            id: "completed",
            header: "Finished",
            cell: ({ row }) => (
              <span className="text-muted-foreground text-xs">
                {row.original.completedAt ? formatDate(row.original.completedAt) : "—"}
              </span>
            ),
          },
        ] satisfies Column<Payout>[],
      }),
    [],
  );
  return (
    <DataTable
      columns={columns}
      data={paged.rows}
      {...paged.table}
      empty={{ title: "No withdrawals yet." }}
    />
  );
};

/** What they sold, what they are owed, and what has been paid out. */
export const EarningsTab = ({ creatorId, name }: { creatorId: string; name: string }) => {
  const canSeeShare = useStaffPermission("rewards:rules:view");
  const canPay = useStaffPermission("creator:payouts:pay");
  const { data, isLoading, refetch } = useCreatorMoney(creatorId, true);
  const { data: share } = useCreatorShare(canSeeShare ? creatorId : null);
  const [sharing, setSharing] = useState(false);

  if (isLoading) return <Skeleton skeleton="page" />;
  if (!data) {
    return (
      <InfoCard title="Earnings">
        <div className="flex flex-wrap items-center gap-3">
          <Muted>Their earnings didn&apos;t load.</Muted>
          <Button size="sm" variant="outline" onClick={() => void refetch()}>
            Try again
          </Button>
        </div>
      </InfoCard>
    );
  }

  return (
    <>
      {data.balances.length === 0 ? (
        <InfoCard title="Balance" icon={Wallet}>
          <Muted>They haven&apos;t earned anything yet.</Muted>
        </InfoCard>
      ) : (
        data.balances.map((b) => (
          <section key={b.currency} aria-label={`Balance in ${b.currency}`} className="space-y-2">
            {data.balances.length > 1 && (
              <h2 className="text-foreground text-sm font-medium">{b.currency}</h2>
            )}
            <StatStrip
              stats={[
                {
                  label: "Ready to withdraw",
                  value: formatMoney(b.availableMinor, b.currency),
                },
                {
                  label: "On hold",
                  value: formatMoney(b.heldMinor, b.currency),
                  hint: `For ${data.holdDays} days after a sale`,
                },
                { label: "Being paid", value: formatMoney(b.requestedMinor, b.currency) },
                { label: "Paid out", value: formatMoney(b.paidOutMinor, b.currency) },
                ...(b.owedBackMinor > 0
                  ? [
                      {
                        label: "Owed back",
                        value: formatMoney(b.owedBackMinor, b.currency),
                        hint: "Taken off the next withdrawal",
                      },
                    ]
                  : []),
              ]}
            />
          </section>
        ))
      )}

      <SubTabs
        tabs={[
          {
            value: "sales",
            label: "Sales and share",
            icon: BarChart3,
            content: (
              <div className="grid gap-6 lg:grid-cols-2">
                <InfoCard
                  title="Sales"
                  description={`The last ${data.earnings.days} days, before our share.`}
                >
                  <PropertyList
                    items={[
                      ...data.earnings.cash.map((c) => ({
                        label: `Sold in ${c.currency}`,
                        value: `${formatMoney(c.amountMinor, c.currency)} from ${c.sales} ${c.sales === 1 ? "sale" : "sales"}`,
                      })),
                      {
                        label: "Sold for tokens",
                        value: `${data.earnings.tokens.toLocaleString()} tokens from ${data.earnings.tokenSales} ${data.earnings.tokenSales === 1 ? "sale" : "sales"}`,
                      },
                    ]}
                  />
                </InfoCard>
                {canSeeShare && (
                  <InfoCard
                    title="Share of token sales"
                    className="self-start"
                    action={
                      <Button size="sm" variant="outline" onClick={() => setSharing(true)}>
                        View or change
                      </Button>
                    }
                  >
                    <PropertyList
                      items={[
                        {
                          label: "Share",
                          value:
                            share &&
                            `${share.sharePercent}%${share.isDefault ? " (platform default)" : ""}`,
                        },
                        {
                          label: "Paid per bought token",
                          value: share && formatMoney(share.payoutMinorPerToken, share.currency),
                        },
                      ]}
                    />
                  </InfoCard>
                )}
              </div>
            ),
          },
          {
            value: "withdrawals",
            label: "Withdrawals",
            icon: Wallet,
            count: data.payouts.length,
            alert: data.payouts.some((p) => p.status === "requested"),
            content: (
              <>
                {canPay && (
                  <div className="flex justify-end">
                    <Button asChild size="sm" variant="outline">
                      <Link href="/creator-payouts">Open payouts</Link>
                    </Button>
                  </div>
                )}
                <PayoutTable payouts={data.payouts} />
              </>
            ),
          },
          {
            value: "banks",
            label: "Bank accounts",
            icon: Landmark,
            count: data.accounts.length,
            content: (
              <InfoCard title="Bank accounts" icon={Landmark}>
                {data.accounts.length ? (
                  <ul className="divide-border divide-y text-sm">
                    {data.accounts.map((a) => (
                      <li
                        key={a.currency}
                        className="flex flex-wrap items-center justify-between gap-2 py-2.5"
                      >
                        <span>
                          <span className="text-foreground block font-medium">
                            {a.bankName}, ending {a.accountEnding}
                          </span>
                          <span className="text-muted-foreground text-xs">
                            {a.accountName}, {countryName(a.bankCountry)}
                          </span>
                        </span>
                        <span className="text-muted-foreground text-xs">
                          {a.currency}, changed {formatDate(a.updatedAt)}
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <Muted>None added.</Muted>
                )}
              </InfoCard>
            ),
          },
        ]}
      />

      {sharing && (
        <CreatorShareDialog creatorId={creatorId} name={name} onClose={() => setSharing(false)} />
      )}
    </>
  );
};
