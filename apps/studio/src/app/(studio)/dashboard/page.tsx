"use client";

import { BookOpen, Coins, GraduationCap, Heart, TrendingUp, Users } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";

import {
  Button,
  EmptyState,
  Loader,
  PageLayout,
  Skeleton,
  Statistics,
  WidgetRenderer,
  cn,
  listParam,
  useListParams,
  type ChartWidget,
  type TableWidget,
} from "@datarango/ui";

import { useCreatorEarnings, useCreatorStats, type StatsWindow } from "@/hooks/creator";

const WINDOWS: { value: StatsWindow; label: string }[] = [
  { value: 7, label: "7 days" },
  { value: 30, label: "30 days" },
  { value: 90, label: "90 days" },
  { value: 365, label: "12 months" },
];

const STATUS_LABEL: Record<string, string> = {
  draft: "Draft",
  review: "In review",
  published: "Published",
  archived: "Archived",
};
const STATUS_BY_NUMBER = ["Draft", "In review", "Published", "Archived"];

const SOURCE_LABEL: Record<string, string> = {
  free: "Free",
  subscription: "Subscription",
  seat: "Organization seat",
  payAsYouGo: "Cash purchase",
  token: "Tokens",
};

const SYMBOL: Record<string, string> = { NGN: "₦", USD: "$" };

const money = (minor: number, currency: string) =>
  `${SYMBOL[currency] ?? `${currency} `}${(minor / 100).toLocaleString(undefined, { maximumFractionDigits: 0 })}`;

/** Daily points, or weekly sums over a year so the chart stays readable. */
const bucket = <T extends { day: string }>(
  points: T[],
  days: number,
  sum: (into: T, from: T) => T,
): { label: string; point: T }[] => {
  const label = (iso: string) =>
    new Date(`${iso}T00:00:00Z`).toLocaleDateString(undefined, {
      day: "numeric",
      month: "short",
      timeZone: "UTC",
    });
  if (days <= 90) return points.map((p) => ({ label: label(p.day), point: p }));
  const weeks: { label: string; point: T }[] = [];
  points.forEach((p, i) => {
    if (i % 7 === 0) weeks.push({ label: label(p.day), point: { ...p } });
    else weeks[weeks.length - 1]!.point = sum(weeks[weeks.length - 1]!.point, p);
  });
  return weeks;
};

export default function CreatorDashboardPage() {
  return (
    <Suspense fallback={<Loader />}>
      <Dashboard />
    </Suspense>
  );
}

/** The creator's numbers: learners, completions, followers, favorites and earnings. */
const Dashboard = () => {
  const { params, set } = useListParams({ days: listParam.number(30) });
  const days = (WINDOWS.some((w) => w.value === params.days) ? params.days : 30) as StatsWindow;
  const { data: stats, isLoading } = useCreatorStats(days);
  const { data: earnings } = useCreatorEarnings(days);

  const windowPicker = (
    <div role="group" aria-label="Period" className="bg-muted inline-flex rounded-md p-0.5">
      {WINDOWS.map((w) => (
        <button
          key={w.value}
          type="button"
          onClick={() => set({ days: w.value })}
          aria-pressed={days === w.value}
          className={cn(
            "rounded-sm px-3 py-1 text-sm transition-colors",
            days === w.value
              ? "bg-card text-foreground font-medium shadow-xs"
              : "text-foreground-muted hover:text-foreground",
          )}
        >
          {w.label}
        </button>
      ))}
    </div>
  );

  if (isLoading || !stats) {
    return (
      <PageLayout title="Dashboard" actions={[windowPicker]}>
        <Skeleton skeleton="dashboard" />
      </PageLayout>
    );
  }

  if (stats.courses === 0) {
    return (
      <PageLayout title="Dashboard">
        <EmptyState
          icon={BookOpen}
          title="Your numbers start with your first course"
          hint="Create a course and this page fills in as learners enroll, finish and follow you."
          action={
            <Button asChild>
              <Link href="/courses">Go to courses</Link>
            </Button>
          }
        />
      </PageLayout>
    );
  }

  const completionRate =
    stats.enrollments > 0 ? Math.round((stats.completions / stats.enrollments) * 100) : null;
  const period = WINDOWS.find((w) => w.value === days)!.label.toLowerCase();
  const newFollowers = stats.daily.reduce((s, d) => s + d.followers, 0);
  const primaryCash = [...(earnings?.cash ?? [])].sort((a, b) => b.amountMinor - a.amountMinor)[0];
  const cashCurrency = primaryCash?.currency ?? "NGN";

  const activity = bucket(stats.daily, days, (a, b) => ({
    ...a,
    enrollments: a.enrollments + b.enrollments,
    completions: a.completions + b.completions,
    followers: a.followers + b.followers,
  }));

  const learningWidget: ChartWidget = {
    id: "learning",
    name: "Enrollments and completions",
    type: "data",
    dataType: "chart",
    chartType: "area",
    data: {
      labels: activity.map((a) => a.label),
      series: [
        { name: "Enrollments", data: activity.map((a) => a.point.enrollments) },
        { name: "Completions", data: activity.map((a) => a.point.completions) },
      ],
    },
  };

  const followersWidget: ChartWidget = {
    id: "followers",
    name: "New followers",
    type: "data",
    dataType: "chart",
    chartType: "bar",
    data: {
      labels: activity.map((a) => a.label),
      series: [{ name: "Followers", data: activity.map((a) => a.point.followers) }],
    },
  };

  const sources = stats.enrollmentsBySource.filter((s) => s.count > 0);
  const sourceWidget: ChartWidget = {
    id: "sources",
    name: "How learners joined",
    type: "data",
    dataType: "chart",
    chartType: "donut",
    data: {
      labels: sources.map((s) => SOURCE_LABEL[s.key] ?? s.key),
      series: [{ name: "Enrollments", data: sources.map((s) => s.count) }],
    },
  };

  const statusWidget: ChartWidget = {
    id: "status",
    name: "Courses by status",
    type: "data",
    dataType: "chart",
    chartType: "pie",
    data: {
      labels: stats.coursesByStatus.map((s) => STATUS_LABEL[s.key] ?? s.key),
      series: [{ name: "Courses", data: stats.coursesByStatus.map((s) => s.count) }],
    },
  };

  const earningDays = earnings
    ? bucket(earnings.daily, days, (a, b) => ({
        ...a,
        tokens: a.tokens + b.tokens,
        cashMinor: a.cashMinor + b.cashMinor,
      }))
    : [];

  const cashWidget: ChartWidget = {
    id: "cash",
    name: `Cash sales (${cashCurrency})`,
    type: "data",
    dataType: "chart",
    chartType: "bar",
    data: {
      labels: earningDays.map((d) => d.label),
      series: [
        { name: "Sales", data: earningDays.map((d) => Math.round(d.point.cashMinor / 100)) },
      ],
    },
  };

  const tokenWidget: ChartWidget = {
    id: "tokens",
    name: "Tokens spent on your courses",
    type: "data",
    dataType: "chart",
    chartType: "line",
    data: {
      labels: earningDays.map((d) => d.label),
      series: [{ name: "Tokens", data: earningDays.map((d) => d.point.tokens) }],
    },
  };

  const topWidget: TableWidget = {
    id: "top-courses",
    name: "Top courses",
    type: "data",
    dataType: "table",
    columns: [
      { key: "course", label: "Course" },
      { key: "status", label: "Status" },
      { key: "enrollments", label: "Enrollments" },
      { key: "completions", label: "Completions" },
      { key: "rate", label: "Completion" },
      { key: "favorites", label: "Favorites" },
    ],
    rows: stats.topCourses.map((c) => ({
      course: c.title,
      status: STATUS_BY_NUMBER[c.status] ?? "",
      enrollments: String(c.enrollments),
      completions: String(c.completions),
      rate: c.enrollments > 0 ? `${Math.round((c.completions / c.enrollments) * 100)}%` : "—",
      favorites: String(c.favorites),
    })),
  };

  return (
    <PageLayout
      title="Dashboard"
      subtitle={`Your courses over the last ${period}.`}
      actions={[windowPicker]}
    >
      <div className="space-y-6">
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6">
          <Statistics
            label="Learners"
            icon={Users}
            value={stats.learners.toLocaleString()}
            description={`Across ${stats.courses} course${stats.courses === 1 ? "" : "s"}`}
          />
          <Statistics
            label="New enrollments"
            icon={GraduationCap}
            value={stats.enrollments.toLocaleString()}
            description={`In the last ${period}`}
          />
          <Statistics
            label="Completion rate"
            icon={TrendingUp}
            value={completionRate === null ? "—" : `${completionRate}%`}
            description={`${stats.completions.toLocaleString()} completed`}
          />
          <Statistics
            label="Followers"
            icon={Users}
            value={stats.followers.toLocaleString()}
            description={`${newFollowers > 0 ? "+" : ""}${newFollowers} in the last ${period}`}
          />
          <Statistics
            label="Favorites"
            icon={Heart}
            value={stats.favorites.toLocaleString()}
            description="Saves across your courses"
          />
          <Statistics
            label="Earnings"
            icon={Coins}
            value={primaryCash ? money(primaryCash.amountMinor, primaryCash.currency) : "—"}
            description={
              earnings
                ? `${earnings.tokens.toLocaleString()} tokens · ${(
                    earnings.cash.reduce((s, c) => s + c.sales, 0) + earnings.tokenSales
                  ).toLocaleString()} sales`
                : "Loading…"
            }
          />
        </div>

        <div className="grid gap-6 xl:grid-cols-3">
          <div className="xl:col-span-2">
            <WidgetRenderer widget={learningWidget} />
          </div>
          {sources.length > 0 ? (
            <WidgetRenderer widget={sourceWidget} />
          ) : (
            <WidgetRenderer widget={statusWidget} />
          )}
        </div>

        <div className="grid gap-6 xl:grid-cols-3">
          <WidgetRenderer widget={cashWidget} />
          <WidgetRenderer widget={tokenWidget} />
          <WidgetRenderer widget={followersWidget} />
        </div>

        <div className="grid gap-6 xl:grid-cols-3">
          <div className="xl:col-span-2">
            <WidgetRenderer widget={topWidget} />
          </div>
          {sources.length > 0 && <WidgetRenderer widget={statusWidget} />}
        </div>

        {earnings && earnings.cash.length > 1 && (
          <p className="text-foreground-muted text-xs">
            Cash sales in other currencies:{" "}
            {earnings.cash
              .filter((c) => c.currency !== cashCurrency)
              .map((c) => `${money(c.amountMinor, c.currency)} (${c.sales})`)
              .join(", ")}
            .
          </p>
        )}
      </div>
    </PageLayout>
  );
};
