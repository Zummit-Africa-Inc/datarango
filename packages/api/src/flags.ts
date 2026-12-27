"use client";

import { useCallback } from "react";

import { useApi } from "./use-api";

/**
 * The feature flags the apps check, by name. These are built in: part of the
 * product and on for everyone by default, except those in `OFF_BY_DEFAULT`. The
 * accounts service seeds them and treats one with no row as its default, so
 * only staff changing one in admin → Feature Flags changes its feature. Use these constants rather than string
 * literals so a typo can't silently hide a feature for everyone.
 */
export const FLAGS = {
  /** The AI helper on the lesson page (learners still opt in to AI themselves). */
  studyHelper: "ai.study-helper",
  /** The assistant button and chats in every app (people still opt in to AI themselves). */
  chatbot: "ai.chatbot",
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
  /** Creators selling their own courses for tokens. Datarango's courses always can. */
  creatorTokenPricing: "courses.creator-token-pricing",
} as const;

export type FlagKey = (typeof FLAGS)[keyof typeof FLAGS];

/** Built in, but waiting for staff to turn them on. */
const OFF_BY_DEFAULT: ReadonlySet<string> = new Set([FLAGS.creatorTokenPricing]);

const BUILT_IN: ReadonlySet<string> = new Set(
  Object.values(FLAGS).filter((key) => !OFF_BY_DEFAULT.has(key)),
);

/**
 * Whether a flag is on given what the server said. Until it has answered (or
 * if it can't be reached) a built-in flag counts as its default and any other as off.
 */
export const isOn = (flags: string[] | undefined, key: string) =>
  flags ? flags.includes(key) : BUILT_IN.has(key);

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
 * Whether one flag is on. A built-in flag is on while loading and on error,
 * so its feature shows unless the server says staff turned it off.
 *
 * @example const gpu = useFlag(FLAGS.cashPrizes);
 */
export const useFlag = (key: FlagKey | (string & {})) => isOn(useFeatureFlags().data?.flags, key);

/**
 * Whether one flag is on, and whether that is known yet. For a whole page
 * behind a flag: show a loader while `loading`, then the page or a "not
 * available" notice, instead of flashing the notice before the flags arrive.
 */
export const useFlagState = (key: FlagKey | (string & {})) => {
  const { data, isLoading } = useFeatureFlags();
  return { on: isOn(data?.flags, key), loading: isLoading };
};

/** A predicate over the flags on for the signed-in person, for filtering lists such as nav. */
export const useFlagCheck = () => {
  const { data } = useFeatureFlags();
  return useCallback((key: string) => isOn(data?.flags, key), [data]);
};
