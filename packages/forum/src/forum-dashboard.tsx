"use client";

import {
  AlertTriangle,
  ArrowLeft,
  MessageSquare,
  MessagesSquare,
  ShieldAlert,
  Users,
} from "lucide-react";
import { useState } from "react";

import { Badge, Button, EmptyState, Skeleton, StatCard, TabList, TabPanel } from "@datarango/ui";

import { CourseForum } from "./course-forum";
import { ago } from "./forum-ui";
import { useForumDashboard, useModerationLog } from "./hooks";
import type { DashboardScope, ModerationLogEntry } from "./types";

const ROLE: Record<string, string> = {
  creator: "Instructor",
  organization: "Organization",
  staff: "Staff",
};

const ACTION: Record<string, string> = {
  hide: "Hid",
  unhide: "Unhid",
  remove: "Removed",
  restore: "Restored",
  pin: "Pinned",
  unpin: "Unpinned",
  lock: "Locked",
  unlock: "Unlocked",
  kick: "Suspended",
  ban: "Banned",
  lift: "Lifted a restriction on",
};

/**
 * Every course forum a moderator looks after: totals, each course, what's new
 * and what's been done. A course opens its forum with the moderator's tools.
 *
 * `scope` picks which forums: the creator's own courses, the organization's
 * (rendered under its org route), or every course for staff.
 */
export const ForumDashboard = ({ scope }: { scope: DashboardScope }) => {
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
            <ArrowLeft />
            All courses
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
        title={
          error?.status === 403
            ? "You can't see these discussions"
            : "Discussions couldn't be loaded"
        }
        hint={error?.status === 403 ? undefined : "Try again shortly."}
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
          { value: "overview", label: "Overview" },
          { value: "log", label: "Moderation log" },
        ]}
      />

      <TabPanel selected={tab} value="overview" className="space-y-6 pt-4" animated={false}>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard label="Threads" value={data.threads} icon={MessagesSquare} />
          <StatCard label="Replies" value={data.replies} icon={MessageSquare} />
          <StatCard label="Followers" value={data.followers} icon={Users} />
          <StatCard
            label="Needs attention"
            value={data.needsAttention}
            hint={`${data.activeRestrictions} active restriction${data.activeRestrictions === 1 ? "" : "s"}`}
            icon={AlertTriangle}
          />
        </div>

        <section className="space-y-3">
          <h2 className="font-display text-foreground font-semibold">Courses</h2>
          {data.courses.length === 0 ? (
            <EmptyState
              variant="inline"
              icon={MessagesSquare}
              title="No discussions yet"
              hint="Threads appear here once learners start talking."
            />
          ) : (
            <div className="border-border overflow-x-auto rounded-md border">
              <table className="w-full text-sm">
                <thead className="bg-muted/50 text-foreground-muted text-left text-xs">
                  <tr>
                    <th className="px-4 py-2 font-medium">Course</th>
                    <th className="px-4 py-2 text-right font-medium">Threads</th>
                    <th className="px-4 py-2 text-right font-medium">Replies</th>
                    <th className="px-4 py-2 text-right font-medium">Followers</th>
                    <th className="px-4 py-2 text-right font-medium">Participants</th>
                    <th className="px-4 py-2 text-right font-medium">Attention</th>
                    <th className="px-4 py-2 font-medium">Last activity</th>
                  </tr>
                </thead>
                <tbody className="divide-border divide-y">
                  {data.courses.map((c) => (
                    <tr key={c.courseId}>
                      <td className="px-4 py-2.5">
                        <button
                          type="button"
                          className="text-foreground hover:text-primary text-left font-medium"
                          onClick={() => open(c.courseId, c.courseTitle)}
                        >
                          {c.courseTitle}
                        </button>
                      </td>
                      <td className="px-4 py-2.5 text-right tabular-nums">{c.threads}</td>
                      <td className="px-4 py-2.5 text-right tabular-nums">{c.replies}</td>
                      <td className="px-4 py-2.5 text-right tabular-nums">{c.followers}</td>
                      <td className="px-4 py-2.5 text-right tabular-nums">{c.participants}</td>
                      <td className="px-4 py-2.5 text-right tabular-nums">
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
            <h2 className="font-display text-foreground font-semibold">Recent threads</h2>
            {data.recentThreads.length === 0 ? (
              <p className="text-foreground-muted text-sm">Nothing yet.</p>
            ) : (
              <ul className="divide-border border-border divide-y rounded-md border">
                {data.recentThreads.map((t) => (
                  <li key={t.id}>
                    <button
                      type="button"
                      className="hover:bg-muted/50 block w-full px-4 py-2.5 text-left"
                      onClick={() => open(t.courseId, t.courseTitle, t.id)}
                    >
                      <p className="text-foreground flex items-center gap-2 text-sm font-medium">
                        <span className="truncate">{t.title}</span>
                        {t.visibility !== "visible" && (
                          <Badge tone="warning" size="sm">
                            {t.visibility}
                          </Badge>
                        )}
                      </p>
                      <p className="text-foreground-subtle text-xs">
                        {t.courseTitle} · {t.author.name} · {t.replyCount}{" "}
                        {t.replyCount === 1 ? "reply" : "replies"} · {ago(t.lastActivityAt)}
                      </p>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="space-y-3">
            <h2 className="font-display text-foreground font-semibold">Recent moderation</h2>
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
  const [page, setPage] = useState(1);
  const { data, isLoading } = useModerationLog(scope, undefined, page);
  if (isLoading) return <Skeleton skeleton="list" />;
  return (
    <div className="space-y-3">
      <LogList entries={data ?? []} />
      <div className="flex justify-between">
        <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>
          Newer
        </Button>
        <Button
          variant="outline"
          size="sm"
          disabled={(data?.length ?? 0) < 50}
          onClick={() => setPage(page + 1)}
        >
          Older
        </Button>
      </div>
    </div>
  );
};

const LogList = ({ entries }: { entries: ModerationLogEntry[] }) => {
  if (entries.length === 0) {
    return (
      <EmptyState
        variant="inline"
        icon={ShieldAlert}
        title="No moderation yet"
        hint="Every action and its reason is recorded here."
      />
    );
  }
  return (
    <ul className="divide-border border-border divide-y rounded-md border">
      {entries.map((e) => (
        <li key={e.id} className="space-y-0.5 px-4 py-2.5 text-sm">
          <p className="text-foreground flex flex-wrap items-center gap-2">
            <span>
              <span className="font-medium">{ROLE[e.actorRole] ?? e.actorRole}</span>{" "}
              {(ACTION[e.action] ?? e.action).toLowerCase()}{" "}
              {e.targetType === "user" ? (e.targetUserName ?? "a learner") : `a ${e.targetType}`}
              {e.targetType !== "user" && e.targetUserName && ` by ${e.targetUserName}`}
            </span>
            {e.override && (
              <Badge tone="danger" size="sm">
                Override
              </Badge>
            )}
          </p>
          {e.reason && <p className="text-foreground-muted">{e.reason}</p>}
          <p className="text-foreground-subtle text-xs">
            {e.courseTitle ?? "Course"} · {ago(e.createdAt)}
          </p>
        </li>
      ))}
    </ul>
  );
};
