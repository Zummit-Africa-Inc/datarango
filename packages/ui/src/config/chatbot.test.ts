import { describe, expect, it } from "vitest";

import { chatbotTopic, type ChatbotApp, type ChatbotTopic } from "./chatbot";

describe("chatbotTopic", () => {
  it.each<[ChatbotApp, string, ChatbotTopic]>([
    ["web", "/dashboard", "home"],
    ["web", "/dashboard/courses/c1", "course"],
    ["web", "/dashboard/courses/c1/lessons/l1", "lesson"],
    // Graded work never gets quiz suggestions.
    ["web", "/dashboard/courses/c1/test", "course"],
    ["web", "/dashboard/courses/c1/modules/m1/exercise", "course"],
    ["web", "/dashboard/notebooks", "notebook"],
    ["web", "/dashboard/quizzes/q1", "quiz"],
    ["web", "/dashboard/competitions/k1", "competition"],
    ["web", "/dashboard/wallet", "rewards"],
    ["web", "/dashboard/quizzes-old", "home"],
    ["studio", "/grading/a1", "studioGrading"],
    ["studio", "/courses", "studio"],
    ["console", "/members", "orgPeople"],
    ["console", "/overview", "org"],
    ["admin", "/rewards/flags", "adminQueues"],
    ["admin", "/overview", "admin"],
  ])("%s %s is %s", (app, path, topic) => {
    expect(chatbotTopic(app, path)).toBe(topic);
  });
});
