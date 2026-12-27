/** Which app the chatbot is mounted in. Sent to the server with the path. */
export type ChatbotApp = "web" | "studio" | "console" | "admin";

/**
 * What somebody is probably busy with, read from the page they are on. It only
 * chooses the suggestions shown before they type: the server reads the path
 * again for itself, and the question they ask always outranks it.
 */
export type ChatbotTopic =
  | "home"
  | "course"
  | "lesson"
  | "notebook"
  | "quiz"
  | "competition"
  | "dataset"
  | "rewards"
  | "studio"
  | "studioGrading"
  | "studioEarnings"
  | "org"
  | "orgPeople"
  | "orgReports"
  | "admin"
  | "adminQueues";

const RULES: Record<ChatbotApp, { fallback: ChatbotTopic; paths: [RegExp, ChatbotTopic][] }> = {
  web: {
    fallback: "home",
    paths: [
      // Before "course": these are pages inside a course. An exercise or a test
      // is graded work, so it gets general course suggestions, not quiz help.
      [/^\/dashboard\/courses\/[^/]+\/lessons\//, "lesson"],
      [/^\/dashboard\/(courses|my-courses|favorites)(\/|$)/, "course"],
      [/^\/dashboard\/notebooks(\/|$)/, "notebook"],
      [/^\/dashboard\/quizzes(\/|$)/, "quiz"],
      [/^\/dashboard\/competitions(\/|$)/, "competition"],
      [/^\/dashboard\/datasets(\/|$)/, "dataset"],
      [/^\/dashboard\/(wallet|achievements|leaderboard|certificates)(\/|$)/, "rewards"],
    ],
  },
  studio: {
    fallback: "studio",
    paths: [
      [/^\/(grading|proctoring)(\/|$)/, "studioGrading"],
      [/^\/(earnings|wallet)(\/|$)/, "studioEarnings"],
    ],
  },
  console: {
    fallback: "org",
    paths: [
      [/^\/(members|roles|policies)(\/|$)/, "orgPeople"],
      [/^\/(progress|insights|assignments|grading)(\/|$)/, "orgReports"],
    ],
  },
  admin: {
    fallback: "admin",
    paths: [[/^\/(review|rewards|courses|quizzes)(\/|$)/, "adminQueues"]],
  },
};

export const chatbotTopic = (app: ChatbotApp, pathname: string): ChatbotTopic => {
  const { fallback, paths } = RULES[app];
  return paths.find(([pattern]) => pattern.test(pathname))?.[1] ?? fallback;
};

/** Files the composer takes: text the model can read, never images or archives. */
export const CHATBOT_FILE_TYPES = [
  ".txt",
  ".md",
  ".csv",
  ".tsv",
  ".json",
  ".py",
  ".ipynb",
  ".sql",
  ".r",
  ".js",
  ".ts",
  ".yaml",
  ".yml",
  ".log",
] as const;
export const CHATBOT_MAX_FILES = 3;
export const CHATBOT_MAX_FILE_BYTES = 1024 * 1024;
/** Matches the server's limit on one message. */
export const CHATBOT_MAX_TEXT = 4000;
