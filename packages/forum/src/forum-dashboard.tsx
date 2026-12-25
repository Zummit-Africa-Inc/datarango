"use client";

import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  MessageSquare,
  MessagesSquare,
  ShieldAlert,
  Users,
} from "lucide-react";

import {
  Badge,
  Button,
  DataTable,
  EmptyState,
  Skeleton,
  StatCard,
  TabList,
  TabPanel,
  createColumns,
  type Column,
  useTabParam,
} from "@datarango/ui";
import type { CourseForumSummary, DashboardScope, ModerationLogEntry, RecentThread } from "./types";
import { useForumDashboard, useModerationLog } from "./hooks";
import { CourseForum } from "./course-forum";
import { useAgo } from "./forum-ui";

const DASHBOARD_TABS = ["overview", "log"] as const;

const ROLES = ["creator", "organization", "staff"] as const;
const ACTIONS = [
  "hide",
  "unhide",
  "remove",
  "restore",
  "pin",
  "unpin",
  "lock",
  "unlock",
  "kick",
  "ban",
  "lift",
] as const;
const VISIBILITIES = ["hidden", "removed", "deleted", "visible"] as const;
const isOneOf = <T extends string>(list: readonly T[], value: string): value is T =>
  (list as readonly string[]).includes(value);

/**
 * Every course forum a moderator looks after: totals, each course, what's new
 * and what's been done. A course opens its forum with the moderator's tools.
 *
 * `scope` picks which forums: the creator's own courses, the organization's
 * (rendered under its org route), or every course for staff.
 */
export const ForumDashboard = ({ scope }: { scope: DashboardScope }) => {
  const t = useTranslations("forum");
  const ago = useAgo();
  const [course, setCourse] = useState<{ id: string; title: string } | null>(null);
  const [thread, setThread] = useState<string | null>(null);
  // The open tab lives in the URL (?forum=; the page around it may use ?tab=).
  const [tab, setTab] = useTabParam(DASHBOARD_TABS, "overview", "forum");
  const { data, isLoading, error } = useForumDashboard(scope);

  if (course) {
    return (
      <div className="space-y-4">
        <div className="flex items-center gap-3">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setCourse(null);
              setThread(null);
            }}
          >
            <ArrowLeft className="rtl:rotate-180" />
            {t("dashboard.allCourses")}
          </Button>
          <h2 className="font-display text-foreground text-lg font-semibold">{course.title}</h2>
        </div>
        <CourseForum courseId={course.id} threadId={thread} onThreadChange={setThread} />
      </div>
    );
  }

  if (isLoading) return <Skeleton skeleton="dashboard" />;
  if (!data) {
    return (
      <EmptyState
        icon={MessagesSquare}
        title={error?.status === 403 ? t("dashboard.forbidden") : t("dashboard.loadFailed")}
        hint={error?.status === 403 ? undefined : t("tryAgainShortly")}
      />
    );
  }

  const open = (id: string, title: string, threadId: string | null = null) => {
    setCourse({ id, title });
    setThread(threadId);
  };

  return (
    <div>
      <TabList
        activeTab={tab}
        onTabChange={setTab}
        tabs={[
          { value: "overview", label: t("dashboard.overview") },
          { value: "log", label: t("dashboard.log") },
        ]}
      />

      <TabPanel selected={tab} value="overview" className="space-y-6 pt-4" animated={false}>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard label={t("tabs.threads")} value={data.threads} icon={MessagesSquare} />
          <StatCard label={t("replies")} value={data.replies} icon={MessageSquare} />
          <StatCard label={t("tabs.followers")} value={data.followers} icon={Users} />
          <StatCard
            label={t("dashboard.needsAttention")}
            value={data.needsAttention}
            hint={t("dashboard.activeRestrictions", { count: data.activeRestrictions })}
            icon={AlertTriangle}
          />
        </div>

        <section className="space-y-3">
          <h2 className="font-display text-foreground font-semibold">{t("dashboard.courses")}</h2>
          {data.courses.length === 0 ? (
            <EmptyState
              variant="inline"
              icon={MessagesSquare}
              title={t("dashboard.noDiscussions")}
              hint={t("dashboard.noDiscussionsHint")}
            />
          ) : (
            <DataTable
              columns={courseColumns(t, ago, open)}
              data={data.courses}
              total={data.courses.length}
              pageSize={Math.max(data.courses.length, 1)}
              onPageChange={() => undefined}
              showPageSizeChange={false}
              onRowClick={(row) => open(row.original.courseId, row.original.courseTitle)}
            />
          )}
        </section>

        <div className="grid gap-6 lg:grid-cols-2">
          <section className="space-y-3">
            <h2 className="font-display text-foreground font-semibold">
              {t("dashboard.recentThreads")}
            </h2>
            <DataTable
              columns={threadColumns(t, ago)}
              data={data.recentThreads}
              total={data.recentThreads.length}
              pageSize={Math.max(data.recentThreads.length, 1)}
              onPageChange={() => undefined}
              showPageSizeChange={false}
              onRowClick={(row) =>
                open(row.original.courseId, row.original.courseTitle, row.original.id)
              }
              empty={{ title: t("dashboard.nothingYet") }}
            />
          </section>

          <section className="space-y-3">
            <h2 className="font-display text-foreground font-semibold">
              {t("dashboard.recentModeration")}
            </h2>
            <LogList entries={data.recentActions} />
          </section>
        </div>
      </TabPanel>

      <TabPanel selected={tab} value="log" className="pt-4" animated={false}>
        <FullLog scope={scope} />
      </TabPanel>
    </div>
  );
};

const FullLog = ({ scope }: { scope: DashboardScope }) => {
  const t = useTranslations("forum");
  const [page, setPage] = useState(1);
  const { data, isLoading } = useModerationLog(scope, undefined, page);
  if (isLoading) return <Skeleton skeleton="list" />;
  return (
    <div className="space-y-3">
      <LogList entries={data ?? []} />
      <div className="flex justify-between">
        <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>
          {t("dashboard.newer")}
        </Button>
        <Button
          variant="outline"
          size="sm"
          disabled={(data?.length ?? 0) < 50}
          onClick={() => setPage(page + 1)}
        >
          {t("dashboard.older")}
        </Button>
      </div>
    </div>
  );
};

const LogList = ({ entries }: { entries: ModerationLogEntry[] }) => {
  const t = useTranslations("forum");
  const ago = useAgo();
  const columns = useMemo(
    () =>
      createColumns<ModerationLogEntry>({
        columns: [
          {
            id: "action",
            header: t("dashboard.columns.action"),
            cell: ({ row }) => {
              const e = row.original;
              return (
                <div className="min-w-0 space-y-0.5">
                  <p className="text-foreground flex flex-wrap items-center gap-2 text-sm">
                    <span>
                      {t.rich("log.line", {
                        actor: isOneOf(ROLES, e.actorRole)
                          ? t(`log.role.${e.actorRole}`)
                          : e.actorRole,
                        action: isOneOf(ACTIONS, e.action) ? t(`log.action.${e.action}`) : e.action,
                        target:
                          e.targetType === "user"
                            ? (e.targetUserName ?? t("log.aLearner"))
                            : e.targetType === "thread"
                              ? t("log.aThread")
                              : t("log.aPost"),
                        b: (chunks) => <span className="font-medium">{chunks}</span>,
                      })}
                      {e.targetType !== "user" &&
                        e.targetUserName &&
                        ` ${t("log.byAuthor", { name: e.targetUserName })}`}
                    </span>
                    {e.override && (
                      <Badge tone="danger" size="sm">
                        {t("log.override")}
                      </Badge>
                    )}
                  </p>
                  {e.reason && (
                    <p className="text-foreground-muted text-xs break-words">{e.reason}</p>
                  )}
                </div>
              );
            },
          },
          {
            id: "course",
            header: t("dashboard.course"),
            cell: ({ row }) => (
              <span className="text-foreground-muted text-xs">
                {row.original.courseTitle ?? "—"}
              </span>
            ),
          },
          {
            id: "when",
            header: t("dashboard.columns.when"),
            cell: ({ row }) => (
              <span className="text-foreground-subtle text-xs">{ago(row.original.createdAt)}</span>
            ),
          },
        ] satisfies Column<ModerationLogEntry>[],
      }),
    [t, ago],
  );

  if (entries.length === 0) {
    return (
      <EmptyState
        variant="inline"
        icon={ShieldAlert}
        title={t("dashboard.noModeration")}
        hint={t("dashboard.noModerationHint")}
      />
    );
  }
  return (
    <DataTable
      columns={columns}
      data={entries}
      total={entries.length}
      pageSize={Math.max(entries.length, 1)}
      onPageChange={() => undefined}
      showPageSizeChange={false}
    />
  );
};

type Translate = ReturnType<typeof useTranslations<"forum">>;
type Ago = ReturnType<typeof useAgo>;

const courseColumns = (t: Translate, ago: Ago, open: (id: string, title: string) => void) =>
  createColumns<CourseForumSummary>({
    columns: [
      {
        id: "course",
        header: t("dashboard.course"),
        cell: ({ row }) => (
          <button
            type="button"
            className="text-foreground hover:text-primary text-start font-medium"
            onClick={(e) => {
              e.stopPropagation();
              open(row.original.courseId, row.original.courseTitle);
            }}
          >
            {row.original.courseTitle}
          </button>
        ),
      },
      {
        id: "threads",
        header: t("tabs.threads"),
        cell: ({ row }) => <span className="tabular-nums">{row.original.threads}</span>,
      },
      {
        id: "replies",
        header: t("replies"),
        cell: ({ row }) => <span className="tabular-nums">{row.original.replies}</span>,
      },
      {
        id: "followers",
        header: t("tabs.followers"),
        cell: ({ row }) => <span className="tabular-nums">{row.original.followers}</span>,
      },
      {
        id: "participants",
        header: t("dashboard.participants"),
        cell: ({ row }) => <span className="tabular-nums">{row.original.participants}</span>,
      },
      {
        id: "attention",
        header: t("dashboard.attention"),
        cell: ({ row }) =>
          row.original.needsAttention > 0 ? (
            <Badge tone="warning" size="sm">
              {row.original.needsAttention}
            </Badge>
          ) : (
            <span className="tabular-nums">0</span>
          ),
      },
      {
        id: "lastActivity",
        header: t("dashboard.lastActivity"),
        cell: ({ row }) => (
          <span className="text-foreground-muted text-xs">
            {row.original.lastActivityAt ? ago(row.original.lastActivityAt) : "—"}
          </span>
        ),
      },
    ] satisfies Column<CourseForumSummary>[],
  });

const threadColumns = (t: Translate, ago: Ago) =>
  createColumns<RecentThread>({
    columns: [
      {
        id: "thread",
        header: t("dashboard.columns.thread"),
        cell: ({ row }) => (
          <p className="text-foreground flex items-center gap-2 text-sm font-medium">
            <span className="truncate">{row.original.title}</span>
            {row.original.visibility !== "visible" && (
              <Badge tone="warning" size="sm">
                {isOneOf(VISIBILITIES, row.original.visibility)
                  ? t(`visibility.${row.original.visibility}`)
                  : row.original.visibility}
              </Badge>
            )}
          </p>
        ),
      },
      {
        id: "course",
        header: t("dashboard.course"),
        cell: ({ row }) => (
          <span className="text-foreground-muted text-xs">{row.original.courseTitle}</span>
        ),
      },
      {
        id: "author",
        header: t("dashboard.columns.author"),
        cell: ({ row }) => <span className="text-xs">{row.original.author.name}</span>,
      },
      {
        id: "replies",
        header: t("replies"),
        cell: ({ row }) => <span className="tabular-nums">{row.original.replyCount}</span>,
      },
      {
        id: "lastActivity",
        header: t("dashboard.lastActivity"),
        cell: ({ row }) => (
          <span className="text-foreground-subtle text-xs">{ago(row.original.lastActivityAt)}</span>
        ),
      },
    ] satisfies Column<RecentThread>[],
  });
