"use client";

import { useCallback } from "react";

import { useApi } from "./use-api";

/**
 * The feature flags the apps check, by name. Staff create the flags with these
 * keys in admin → Feature Flags; a key the server doesn't know is simply off.
 * Use these constants rather than string literals so a typo can't silently
 * hide a feature for everyone.
 */
export const FLAGS = {
  /** The AI helper on the lesson page (learners still opt in to AI themselves). */
  studyHelper: "ai.study-helper",
  /** "Generate with AI" on quizzes and "Suggest a mark" when grading. */
  aiCreatorTools: "ai.creator-tools",
  /** The Ask AI copilots in console Insights and admin. */
  aiCopilots: "ai.copilots",
  /** Self-service account deletion in learner Settings. */
  accountSelfDeletion: "account.self-deletion",
  /** Setting up proctoring and reviewing proctored attempts. */
  proctoring: "proctoring.exams",
  /** The course forum. */
  courseDiscussions: "forum.course-discussions",
  /** Cash (not token) prizes on competitions. */
  cashPrizes: "competitions.cash-prizes",
  /** The browser push switch in notification settings. */
  webPush: "notifications.web-push",
  /** Organization admins giving tokens to members. */
  orgTokenGifts: "wallet.org-token-gifts",
} as const;

export type FlagKey = (typeof FLAGS)[keyof typeof FLAGS];

/**
 * Feature flags on for the signed-in person, from `GET /flags`. Staff manage
 * them in the admin app; a flag is on for its targeted organisations and a
 * stable percentage of everyone else. Read once and cached for a few
 * minutes, so a flag changed in admin reaches open tabs within that time.
 */
export const useFeatureFlags = (enabled = true) =>
  useApi.query<{ flags: string[] }>(["feature-flags"], "/flags", {
    orgScoped: false,
    enabled,
    staleTime: 5 * 60_000,
  });

/**
 * Whether one flag is on. False while loading and on error, so a feature
 * behind a flag stays hidden unless the flag says otherwise.
 *
 * @example const gpu = useFlag(FLAGS.cashPrizes);
 */
export const useFlag = (key: FlagKey | (string & {})) =>
  useFeatureFlags().data?.flags.includes(key) ?? false;

/**
 * Whether one flag is on, and whether that is known yet. For a whole page
 * behind a flag: show a loader while `loading`, then the page or a "not
 * available" notice, instead of flashing the notice before the flags arrive.
 */
export const useFlagState = (key: FlagKey | (string & {})) => {
  const { data, isLoading } = useFeatureFlags();
  return { on: data?.flags.includes(key) ?? false, loading: isLoading };
};

/** A predicate over the flags on for the signed-in person, for filtering lists such as nav. */
export const useFlagCheck = () => {
  const { data } = useFeatureFlags();
  return useCallback((key: string) => data?.flags.includes(key) ?? false, [data]);
};
