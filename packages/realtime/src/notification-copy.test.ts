import { createTranslator, type Locale } from "next-intl";
import { describe, expect, it } from "vitest";

import ar from "../../ui/src/languages/ar.json";
import de from "../../ui/src/languages/de.json";
import en from "../../ui/src/languages/en.json";
import es from "../../ui/src/languages/es.json";
import fr from "../../ui/src/languages/fr.json";
import pt from "../../ui/src/languages/pt.json";
import sw from "../../ui/src/languages/sw.json";
import { notificationCopy } from "./notification-copy";

type Translate = Parameters<typeof notificationCopy>[1];

/** A missing or malformed message throws here instead of showing its key. */
const translator = (locale: Locale, messages: object) =>
  createTranslator({
    locale,
    messages: messages as typeof en,
    namespace: "notifications",
    onError: (error) => {
      throw error;
    },
  }) as unknown as Translate;

const copy = (template: string, payload: Record<string, unknown> = {}, t?: Translate) =>
  notificationCopy(
    { id: "1", template, category: "general", payload, createdAt: "", readAt: null },
    t ?? translator("en", en),
  );

const FULL = {
  courseId: "c1",
  threadId: "t1",
  title: "Pandas",
  courseTitle: "Pandas",
  threadTitle: "Joins",
  actorName: "Ada",
  excerpt: "Hello",
  reason: "Off topic",
  serial: "DR-1",
  error: "Too long",
  toLevel: 4,
  name: "Streak",
  description: "Seven days",
  by: "staff",
};
const TEMPLATES = [
  "course-completed",
  "course-assigned",
  "certificate",
  "course-rejected",
  "competition-deleted",
  "course-published",
  "course-unpublished",
  "media-failed",
  "level-up",
  "forum-reply",
  "forum-mention",
  "forum-thread",
  "forum-moderated",
  "forum-override",
  "broadcast",
  "badge-earned",
  "one-we-have-never-heard-of",
];
const ACTIONS = "hide remove lock unhide restore unlock pin unpin kick ban lift other".split(" ");

describe.each(Object.entries({ ar, de, en, es, fr, pt, sw }))("in %s", (locale, messages) => {
  const t = translator(locale as Locale, messages);

  it.each(TEMPLATES)("%s has a title, with or without its details", (template) => {
    expect(copy(template, FULL, t).title).toBeTruthy();
    expect(copy(template, {}, t).title).toBeTruthy();
  });

  it.each(ACTIONS)("moderation: %s", (action) => {
    expect(copy("forum-moderated", { ...FULL, action }, t).title).toBeTruthy();
    expect(copy("forum-moderated", { action }, t).title).toBeTruthy();
  });
});

describe("where a notification leads", () => {
  it("opens the thing itself, or its list when the event doesn't name it", () => {
    expect(copy("course-completed", FULL).href).toBe("/dashboard/courses/c1");
    expect(copy("course-completed").href).toBe("/dashboard/certificates");
    expect(copy("certificate", FULL).href).toBe("/verify/DR-1");
    expect(copy("forum-reply", FULL).href).toBe("/dashboard/courses/c1?tab=discussion&thread=t1");
    expect(copy("forum-reply").href).toBeUndefined();
  });

  it.each(["/pricing", "https://zummitafrica.com/a"])("staff may link to %s", (link) => {
    expect(copy("broadcast", { link }).href).toBe(link);
  });

  it.each(["javascript:alert(1)", "//evil.test", "/\\evil.test", "http://a.test", "evil.test"])(
    "but not to %s",
    (link) => {
      expect(copy("broadcast", { title: "Hi", link })).toEqual({
        title: "Hi",
        body: undefined,
        href: undefined,
      });
    },
  );
});

it("a rejection shows the reviewer's own words", () => {
  expect(copy("course-rejected", { reason: "Fix lesson 2" }).body).toBe("Fix lesson 2");
});
