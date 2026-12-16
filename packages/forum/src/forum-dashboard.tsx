"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  MessageSquare,
  MessagesSquare,
  ShieldAlert,
  Users,
} from "lucide-react";

import { Badge, Button, EmptyState, Skeleton, StatCard, TabList, TabPanel } from "@datarango/ui";
import type { DashboardScope, ModerationLogEntry } from "./types";
import { useForumDashboard, useModerationLog } from "./hooks";
import { CourseForum } from "./course-forum";
import { useAgo } from "./forum-ui";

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
  const [tab, setTab] = useState("overview");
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
            <div className="border-border overflow-x-auto rounded-md border">
              <table className="w-full text-sm">
                <thead className="bg-muted/50 text-foreground-muted text-start text-xs">
                  <tr>
                    <th className="px-4 py-2 text-start font-medium">{t("dashboard.course")}</th>
                    <th className="px-4 py-2 text-end font-medium">{t("tabs.threads")}</th>
                    <th className="px-4 py-2 text-end font-medium">{t("replies")}</th>
                    <th className="px-4 py-2 text-end font-medium">{t("tabs.followers")}</th>
                    <th className="px-4 py-2 text-end font-medium">
                      {t("dashboard.participants")}
                    </th>
                    <th className="px-4 py-2 text-end font-medium">{t("dashboard.attention")}</th>
                    <th className="px-4 py-2 text-start font-medium">
                      {t("dashboard.lastActivity")}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-border divide-y">
                  {data.courses.map((c) => (
                    <tr key={c.courseId}>
                      <td className="px-4 py-2.5">
                        <button
                          type="button"
                          className="text-foreground hover:text-primary text-start font-medium"
                          onClick={() => open(c.courseId, c.courseTitle)}
                        >
                          {c.courseTitle}
                        </button>
                      </td>
                      <td className="px-4 py-2.5 text-end tabular-nums">{c.threads}</td>
                      <td className="px-4 py-2.5 text-end tabular-nums">{c.replies}</td>
                      <td className="px-4 py-2.5 text-end tabular-nums">{c.followers}</td>
                      <td className="px-4 py-2.5 text-end tabular-nums">{c.participants}</td>
                      <td className="px-4 py-2.5 text-end tabular-nums">
                        {c.needsAttention > 0 ? (
                          <Badge tone="warning" size="sm">
                            {c.needsAttention}
                          </Badge>
                        ) : (
                          0
                        )}
                      </td>
                      <td className="text-foreground-muted px-4 py-2.5">
                        {c.lastActivityAt ? ago(c.lastActivityAt) : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <div className="grid gap-6 lg:grid-cols-2">
          <section className="space-y-3">
            <h2 className="font-display text-foreground font-semibold">
              {t("dashboard.recentThreads")}
            </h2>
            {data.recentThreads.length === 0 ? (
              <p className="text-foreground-muted text-sm">{t("dashboard.nothingYet")}</p>
            ) : (
              <ul className="divide-border border-border divide-y rounded-md border">
                {data.recentThreads.map((th) => (
                  <li key={th.id}>
                    <button
                      type="button"
                      className="hover:bg-muted/50 block w-full px-4 py-2.5 text-start"
                      onClick={() => open(th.courseId, th.courseTitle, th.id)}
                    >
                      <p className="text-foreground flex items-center gap-2 text-sm font-medium">
                        <span className="truncate">{th.title}</span>
                        {th.visibility !== "visible" && (
                          <Badge tone="warning" size="sm">
                            {isOneOf(VISIBILITIES, th.visibility)
                              ? t(`visibility.${th.visibility}`)
                              : th.visibility}
                          </Badge>
                        )}
                      </p>
                      <p className="text-foreground-subtle text-xs">
                        {th.courseTitle} · {th.author.name} ·{" "}
                        {t("replyCount", { count: th.replyCount })} · {ago(th.lastActivityAt)}
                      </p>
                    </button>
                  </li>
                ))}
              </ul>
            )}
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
    <ul className="divide-border border-border divide-y rounded-md border">
      {entries.map((e) => (
        <li key={e.id} className="space-y-0.5 px-4 py-2.5 text-sm">
          <p className="text-foreground flex flex-wrap items-center gap-2">
            <span>
              {t.rich("log.line", {
                actor: isOneOf(ROLES, e.actorRole) ? t(`log.role.${e.actorRole}`) : e.actorRole,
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
          {e.reason && <p className="text-foreground-muted">{e.reason}</p>}
          <p className="text-foreground-subtle text-xs">
            {e.courseTitle ?? t("dashboard.course")} · {ago(e.createdAt)}
          </p>
        </li>
      ))}
    </ul>
  );
};
