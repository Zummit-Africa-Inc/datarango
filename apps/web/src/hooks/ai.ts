"use client";

import { getApi, useApi } from "@datarango/api";

/** The learner's own AI switch (AI is opt-in) and their free daily allowance. */
export interface PersonalAi {
  aiEnabled: boolean;
  dailyTokens: number;
}

export interface AiUsage {
  tokensUsed: number;
  dailyLimit: number | null;
}

const personalKey = ["ai-personal"];
const usageKey = ["ai-personal-usage"];

export const usePersonalAi = () => useApi.query<PersonalAi>(personalKey, "/ai/providers/personal");

export const useSetPersonalAi = () =>
  useApi.mutation<{ enabled: boolean }, PersonalAi>("/ai/providers/personal", {
    method: "PUT",
    invalidates: [personalKey, usageKey],
  });

export const usePersonalAiUsage = (enabled: boolean) =>
  useApi.query<{ usage: AiUsage }>(usageKey, "/ai/providers/usage", {
    enabled,
    params: { feature: "learner_helper" },
  });

export interface HelperCitation {
  lessonId: string;
  lessonTitle: string;
}

interface HelperSession {
  session: { sessionId: string };
}

export const createHelperSession = (courseId: string) =>
  getApi().post<HelperSession>("/ai/assistant/sessions", {
    surface: "learner_helper",
    courseId,
  });

/**
 * Sends one question and streams the answer: `onText` gets each piece as it
 * arrives. Resolves when the answer is complete; throws ApiError when the
 * question is refused before any answer starts (AI off, quota spent, …).
 */
export const askHelper = async (
  sessionId: string,
  body: { content: string; lessonId: string; language: string },
  handlers: {
    onStart?: (citations: HelperCitation[]) => void;
    onText: (text: string) => void;
    onError: (message: string) => void;
  },
  signal?: AbortSignal,
) =>
  getApi().stream(
    `/ai/assistant/sessions/${sessionId}/messages`,
    body,
    (event, data) => {
      const payload = (data ?? {}) as Record<string, unknown>;
      if (event === "start") handlers.onStart?.((payload.citations as HelperCitation[]) ?? []);
      else if (event === "delta") handlers.onText(String(payload.text ?? ""));
      else if (event === "error") handlers.onError(String(payload.message ?? ""));
    },
    { signal },
  );
