import { useTranslations } from "next-intl";
import { useCallback } from "react";

import type { InboxEntry } from "./types";

/**
 * Turns an inbox entry into something a person can read and click.
 *
 * Copy lives on the client rather than the server because the server cannot
 * write the link: only the frontend knows that a completed course lives at
 * `/dashboard/courses/{id}`. A rendered string from the API would arrive as
 * inert text.
 *
 * The fallback is the point of the whole file. Templates are added on the
 * backend — the notification module ships a new one and deploys — so a client
 * that only understands the templates it was built against will meet unknown
 * ones in production. An unknown template renders as a plain, dated entry
 * rather than a blank row, so the worst outcome is vague wording, never a
 * notification that silently isn't there.
 */
export interface NotificationCopy {
  title: string;
  body?: string;
  href?: string;
}

const text = (payload: Record<string, unknown>, key: string): string | undefined => {
  const value = payload[key];
  return typeof value === "string" && value.trim() !== "" ? value : undefined;
};

type Translate = ReturnType<typeof useTranslations<"notifications">>;

/** Moderation actions with their own wording; anything else is "moderated". */
const MODERATION_ACTIONS = [
  "hide",
  "remove",
  "lock",
  "unhide",
  "restore",
  "unlock",
  "pin",
  "unpin",
  "kick",
  "ban",
  "lift",
] as const;
/** These act on the person in a discussion, not on one post. */
const ON_PERSON = new Set(["kick", "ban", "lift"]);

/** `(entry) => copy` in the reader's language. */
export const useNotificationCopy = () => {
  const t = useTranslations("notifications");
  return useCallback((entry: InboxEntry) => notificationCopy(entry, t), [t]);
};

/** The label for a notification category, e.g. "Achievements". */
export const useCategoryLabel = () => {
  const t = useTranslations("notifications.category");
  return (category: string) =>
    t.has(category as Parameters<typeof t>[0])
      ? t(category as Parameters<typeof t>[0])
      : t("general");
};

/** Exported for its tests; components use {@link useNotificationCopy}. */
export const notificationCopy = (entry: InboxEntry, t: Translate): NotificationCopy => {
  const { payload } = entry;

  switch (entry.template) {
    case "course-completed": {
      const courseId = text(payload, "courseId");
      return {
        title: t("courseCompleted.title"),
        body: t("courseCompleted.body"),
        href: courseId ? `/dashboard/courses/${courseId}` : "/dashboard/certificates",
      };
    }

    case "course-assigned": {
      const courseId = text(payload, "courseId");
      return {
        title: t("courseAssigned.title"),
        // The org's name is not in the event — it carries an org id, and
        // resolving names is the accounts service's job. Saying "your
        // organization" is honest; inventing a name would not be.
        body: t("courseAssigned.body"),
        href: courseId ? `/dashboard/courses/${courseId}` : "/dashboard/courses",
      };
    }

    case "certificate": {
      const serial = text(payload, "serial");
      const course = text(payload, "courseTitle");
      return {
        title: t("certificate.title"),
        body: course ? t("certificate.body", { course }) : undefined,
        // The public verification page, not the private list — this is the link
        // people actually send to somebody else.
        href: serial ? `/verify/${serial}` : "/dashboard/certificates",
      };
    }

    case "course-rejected": {
      const courseId = text(payload, "courseId");
      return {
        title: t("courseRejected.title"),
        // The reviewer's own words, verbatim. Summarizing them would throw away
        // the only part that tells the creator what to do — and requiring a
        // reason on the backend and then not showing it would make the whole
        // rule pointless.
        body: text(payload, "reason"),
        // Straight into the builder, which is where the fixing happens.
        href: courseId ? `/courses/${courseId}` : "/courses",
      };
    }

    // CompetitionNotificationConsumer: the owner deleted an open competition
    // before anyone submitted. Nothing to open, so it links to the list.
    case "competition-deleted": {
      const title = text(payload, "title");
      return {
        title: t("competitionDeleted.title"),
        body: title
          ? t("competitionDeleted.body", { title })
          : t("competitionDeleted.bodyUntitled"),
        href: "/dashboard/competitions",
      };
    }

    case "course-published": {
      const courseId = text(payload, "courseId");
      const title = text(payload, "title");
      return {
        title: t("coursePublished.title"),
        body: title ? t("coursePublished.body", { title }) : t("coursePublished.bodyUntitled"),
        href: courseId ? `/courses/${courseId}` : "/courses",
      };
    }

    case "course-unpublished": {
      const courseId = text(payload, "courseId");
      const title = text(payload, "title");
      const by = text(payload, "by") === "staff" ? "staff" : "organization";
      return {
        title: title
          ? t("courseUnpublished.title", { by, title })
          : t("courseUnpublished.titleUntitled", { by }),
        // The reason verbatim, for the same reason a rejection carries one.
        body: text(payload, "reason"),
        href: courseId ? `/courses/${courseId}` : "/courses",
      };
    }

    case "media-failed":
      return {
        title: t("mediaFailed"),
        // Carried through from the media module, which writes these for a
        // person ("sent as text/html but the ticket was issued for image/png").
        body: text(payload, "error"),
        href: "/media",
      };

    // The two gamification celebrations. Everything they say rides on the
    // event (see the settings inbox's copy), so neither needs a lookup.
    case "level-up": {
      const level = payload.toLevel;
      return {
        title: typeof level === "number" ? t("levelUp.titleTo", { level }) : t("levelUp.title"),
        body: t("levelUp.body"),
        href: "/dashboard/achievements",
      };
    }

    case "forum-reply":
    case "forum-mention":
    case "forum-thread":
    case "forum-moderated":
    case "forum-override":
      return forumCopy(entry.template, payload, t);

    // Sent by Datarango staff from the admin dashboard, in the words they wrote.
    case "broadcast": {
      const link = text(payload, "link");
      return {
        title: text(payload, "title") ?? t("broadcast"),
        body: text(payload, "body"),
        // Only our own pages or https links: never javascript:, and "//host" is another
        // site (browsers read "/\host" the same way).
        href: link && (/^\/(?![/\\])/.test(link) || link.startsWith("https://")) ? link : undefined,
      };
    }

    case "badge-earned": {
      const name = text(payload, "name");
      return {
        title: name ? t("badge.titleNamed", { name }) : t("badge.title"),
        body: text(payload, "description"),
        href: "/dashboard/achievements",
      };
    }

    default:
      return { title: text(payload, "title") ?? text(payload, "message") ?? t("fallback") };
  }
};

/** Course forum notifications: each links to the thread on the course page. */
const forumCopy = (
  template: string,
  payload: Record<string, unknown>,
  t: Translate,
): NotificationCopy => {
  const courseId = text(payload, "courseId");
  const threadId = text(payload, "threadId");
  const course = text(payload, "courseTitle") ?? t("forum.yourCourse");
  const thread = text(payload, "threadTitle");
  const actor = text(payload, "actorName") ?? t("forum.someone");
  const excerpt = text(payload, "excerpt");
  const reason = text(payload, "reason");
  const body = reason ? t("forum.reason", { reason }) : undefined;
  const href = courseId
    ? `/dashboard/courses/${courseId}?tab=discussion${threadId ? `&thread=${threadId}` : ""}`
    : undefined;

  switch (template) {
    case "forum-reply":
      return { title: t("forum.reply", { actor, where: thread ?? course }), body: excerpt, href };
    case "forum-mention":
      return { title: t("forum.mention", { actor, where: thread ?? course }), body: excerpt, href };
    case "forum-thread":
      return {
        title: t("forum.thread", { course, thread: thread ?? t("forum.untitled") }),
        body: excerpt,
        href,
      };
    case "forum-moderated": {
      const action = text(payload, "action") ?? "";
      const known = (MODERATION_ACTIONS as readonly string[]).includes(action)
        ? (action as (typeof MODERATION_ACTIONS)[number])
        : null;
      const what = ON_PERSON.has(action)
        ? t("forum.theDiscussion", { course })
        : thread
          ? t("forum.yourPostIn", { thread })
          : t("forum.yourPost");
      return {
        title: known
          ? t(`forum.moderated.${known}`, { what })
          : t("forum.moderated.other", { what }),
        body,
        href,
      };
    }
    default:
      return { title: t("forum.override", { course }), body, href };
  }
};
