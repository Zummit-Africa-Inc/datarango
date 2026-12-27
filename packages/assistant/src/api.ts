import { getApi } from "@datarango/api";
import type { ChatbotAction, ChatbotActivity, ChatbotApp, ChatbotMessageData } from "@datarango/ui";

import type { SentFile } from "./attachments";

export interface Session {
  id: string;
  title: string | null;
  updatedAt: string;
  pinned: boolean;
}

export interface Turn extends ChatbotMessageData {
  actions?: ChatbotAction[];
}

export interface ChatBody {
  content: string;
  page: { app: ChatbotApp; path: string };
  notebook: { path: string; code: string; error: string | null } | null;
  files: SentFile[];
  language: string;
}

/** Staff talk to the admin app's own routes; everyone else shares one set. */
export const sessionsPath = (app: ChatbotApp) =>
  app === "admin" ? "/staff/ai/assistant/sessions" : "/ai/assistant/sessions";

/** Studio belongs to the person, whatever organization was last looked at elsewhere. */
export const isPersonal = (app: ChatbotApp) => app === "studio";

export const createSession = async (app: ChatbotApp) => {
  const { session } = await getApi().post<{ session: Session }>(
    sessionsPath(app),
    { surface: "chatbot" },
    { personal: isPersonal(app) },
  );
  return session;
};

export const readSession = async (app: ChatbotApp, id: string, signal: AbortSignal) => {
  const { messages } = await getApi().get<{ messages: Turn[] }>(`${sessionsPath(app)}/${id}`, {
    signal,
    personal: isPersonal(app),
  });
  return messages;
};

export interface AnswerHandlers {
  onText: (text: string) => void;
  onActivity: (activity: ChatbotActivity) => void;
  onAction: (action: ChatbotAction) => void;
}

export type Ending =
  | { status: "complete" | "refused" | "failed" }
  /** The answer broke off; `code` is the service's own. */
  | { status: "error"; code: string };

/** Sends one question and streams the answer. Throws ApiError when it is refused up front. */
export const ask = async (
  app: ChatbotApp,
  id: string,
  body: ChatBody,
  on: AnswerHandlers,
  signal: AbortSignal,
): Promise<Ending> => {
  // A stream that just stops, without saying how it ended, didn't finish.
  let ending: Ending = { status: "error", code: "assistant.provider_failed" };
  await getApi().stream(
    `${sessionsPath(app)}/${id}/chat`,
    body,
    (event, data) => {
      const payload = (data ?? {}) as Record<string, string>;
      if (event === "delta") on.onText(payload.text ?? "");
      else if (event === "tool") on.onActivity(payload.activity as ChatbotActivity);
      else if (event === "action") on.onAction(data as ChatbotAction);
      else if (event === "done") ending = { status: payload.status as "complete" };
      else if (event === "error") ending = { status: "error", code: payload.code ?? "" };
    },
    { signal, personal: isPersonal(app) },
  );
  return ending;
};

/**
 * Does what a suggestion says, as the person who pressed it. The list of what is
 * possible is here, not in the answer: a suggestion names an id, never an
 * address, and none of these removes, pays for or submits anything.
 */
const REQUESTS: Record<Exclude<ChatbotAction["kind"], "open_page">, (id: string) => string> = {
  enroll_course: (id) => `/learning/enrollment/courses/${id}`,
  favorite_course: (id) => `/learning/catalog/courses/${id}/favorite`,
  join_competition: (id) => `/arena/competitions/${id}/join`,
};

/** What each one changes on the pages that show it. */
export const CHANGED: Record<keyof typeof REQUESTS, string[]> = {
  enroll_course: ["learning-enrollments", "learning-progress"],
  favorite_course: ["favorite-course-ids", "favorite-courses"],
  join_competition: ["arena-competition", "arena-competitions-discover"],
};

const ID = /^[0-9a-f-]{36}$/i;

export const runAction = async (kind: keyof typeof REQUESTS, target: string) => {
  if (!ID.test(target)) throw new Error("Unknown target");
  await getApi().post(REQUESTS[kind](target));
};

/** An address inside this app, or null: never another site. */
export const safePath = (target: string | undefined) =>
  target && /^\/(?![/\\])[\w\-./]*$/.test(target) ? target : null;
