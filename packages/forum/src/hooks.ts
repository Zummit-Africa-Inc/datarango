"use client";

import { useTranslations } from "next-intl";
import { createContext, useContext } from "react";
import { useApiMutation, useApiQuery } from "@datarango/api";

import type {
  Dashboard,
  DashboardScope,
  Follower,
  ModerateAction,
  ModerationLogEntry,
  PersonRef,
  Post,
  Sanction,
  ThreadDetail,
  ThreadList,
  Viewer,
} from "./types";

/**
 * Where the forum routes live for this app. Learners, creators and staff use
 * `/learning/discussions`; an organisation's admins use the org-scoped
 * `/learning/discussions/orgs/{orgId}`, which is what makes them moderators
 * of their organisation's courses.
 */
export const forumBase = (orgId?: string | null) =>
  orgId ? `/learning/discussions/orgs/${orgId}` : "/learning/discussions";

export const ForumBaseContext = createContext<string>(forumBase());

const useBase = () => useContext(ForumBaseContext);

/** Every forum query key starts here, so one invalidation refreshes them all. */
const KEY = "forum";

const everything = [[KEY]];

export interface ThreadQuery {
  tag?: string;
  q?: string;
  filter?: "unanswered" | "mine" | "following" | "hidden";
  sort?: "active" | "new";
  page?: number;
}

export const useThreads = (courseId: string, query: ThreadQuery = {}) => {
  const base = useBase();
  return useApiQuery<ThreadList>(
    [KEY, base, "threads", courseId, query],
    `${base}/courses/${courseId}/threads`,
    { params: { ...query, pageSize: 20 }, orgScoped: false },
  );
};

export const useThread = (threadId: string | null, page = 1) => {
  const base = useBase();
  return useApiQuery<ThreadDetail>(
    [KEY, base, "thread", threadId, page],
    `${base}/threads/${threadId}`,
    { params: { page }, enabled: !!threadId, orgScoped: false },
  );
};

export const useParticipants = (courseId: string, enabled: boolean) => {
  const base = useBase();
  return useApiQuery<PersonRef[]>(
    [KEY, base, "participants", courseId],
    `${base}/courses/${courseId}/participants`,
    { enabled, staleTime: 60_000, orgScoped: false },
  );
};

export const useForumStatus = (courseId: string) => {
  const base = useBase();
  return useApiQuery<Viewer>(
    [KEY, base, "status", courseId],
    `${base}/courses/${courseId}/status`,
    {
      orgScoped: false,
    },
  );
};

export interface NewThread {
  title: string;
  body: string;
  tags: string[];
  lessonId?: string;
}

export const useCreateThread = (courseId: string) => {
  const base = useBase();
  const t = useTranslations("forum");
  return useApiMutation<NewThread, ThreadDetail>(`${base}/courses/${courseId}/threads`, {
    invalidates: everything,
    toast: { success: t("toast.threadPosted") },
  });
};

export const useReply = (threadId: string) => {
  const base = useBase();
  return useApiMutation<{ body: string; parentPostId?: string }, Post>(
    `${base}/threads/${threadId}/replies`,
    { invalidates: everything },
  );
};

export const useEditThread = (threadId: string) => {
  const base = useBase();
  const t = useTranslations("forum");
  return useApiMutation<{ title: string; body: string; tags: string[] }, unknown>(
    `${base}/threads/${threadId}`,
    { method: "PATCH", invalidates: everything, toast: { success: t("toast.saved") } },
  );
};

export const useEditPost = () => {
  const base = useBase();
  const t = useTranslations("forum");
  return useApiMutation<{ postId: string; body: string }, unknown>(
    (v) => `${base}/posts/${v.postId}`,
    { method: "PATCH", invalidates: everything, toast: { success: t("toast.saved") } },
  );
};

export const useDeleteOwn = () => {
  const base = useBase();
  const t = useTranslations("forum");
  return useApiMutation<{ type: "thread" | "post"; id: string }, unknown>(
    (v) => `${base}/${v.type === "thread" ? "threads" : "posts"}/${v.id}`,
    { method: "DELETE", invalidates: everything, toast: { success: t("toast.deleted") } },
  );
};

export const useFollow = (threadId: string) => {
  const base = useBase();
  return useApiMutation<void, unknown>(`${base}/threads/${threadId}/follow`, {
    method: "PUT",
    invalidates: everything,
  });
};

/** PUT follows, DELETE unfollows. */
export const useUnfollow = (threadId: string) => {
  const base = useBase();
  return useApiMutation<void, unknown>(`${base}/threads/${threadId}/follow`, {
    method: "DELETE",
    invalidates: everything,
  });
};

export interface ModerateInput {
  targetType: "thread" | "post";
  targetId: string;
  action: ModerateAction;
  reason?: string;
}

export const useModerate = () => {
  const base = useBase();
  const t = useTranslations("forum");
  return useApiMutation<ModerateInput, ModerationLogEntry>(`${base}/moderate`, {
    invalidates: everything,
    toast: { success: t("toast.done") },
  });
};

export interface SanctionInput {
  userId: string;
  kind: "kick" | "ban";
  days?: number;
  reason: string;
}

export const useSanction = (courseId: string) => {
  const base = useBase();
  const t = useTranslations("forum");
  return useApiMutation<SanctionInput, Sanction>(`${base}/courses/${courseId}/sanctions`, {
    invalidates: everything,
    toast: { success: t("toast.restrictionApplied") },
  });
};

export const useLiftSanction = () => {
  const base = useBase();
  const t = useTranslations("forum");
  return useApiMutation<{ sanctionId: string; reason?: string }, Sanction>(
    (v) => `${base}/sanctions/${v.sanctionId}/lift`,
    { invalidates: everything, toast: { success: t("toast.restrictionLifted") } },
  );
};

export const useSanctions = (courseId: string, enabled: boolean) => {
  const base = useBase();
  return useApiQuery<Sanction[]>(
    [KEY, base, "sanctions", courseId],
    `${base}/courses/${courseId}/sanctions`,
    { enabled, orgScoped: false },
  );
};

export const useCourseFollowers = (courseId: string, enabled: boolean) => {
  const base = useBase();
  return useApiQuery<Follower[]>(
    [KEY, base, "followers", courseId],
    `${base}/courses/${courseId}/followers`,
    { enabled, orgScoped: false },
  );
};

export const useThreadFollowers = (threadId: string, enabled: boolean) => {
  const base = useBase();
  return useApiQuery<Follower[]>(
    [KEY, base, "thread-followers", threadId],
    `${base}/threads/${threadId}/followers`,
    { enabled, orgScoped: false },
  );
};

export const useForumDashboard = (scope: DashboardScope) => {
  const base = useBase();
  return useApiQuery<Dashboard>([KEY, base, "dashboard", scope], `${base}/dashboard`, {
    params: { scope },
    orgScoped: false,
  });
};

export const useModerationLog = (scope: DashboardScope, courseId?: string, page = 1) => {
  const base = useBase();
  return useApiQuery<ModerationLogEntry[]>(
    [KEY, base, "log", scope, courseId ?? null, page],
    `${base}/moderation-log`,
    { params: { scope, courseId, page }, orgScoped: false },
  );
};
