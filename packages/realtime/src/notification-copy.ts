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

export const notificationCopy = (entry: InboxEntry): NotificationCopy => {
  const { payload } = entry;

  switch (entry.template) {
    case "course-completed": {
      const courseId = text(payload, "courseId");
      return {
        title: "Course completed",
        body: "You finished every module. Your certificate is ready.",
        href: courseId ? `/dashboard/courses/${courseId}` : "/dashboard/certificates",
      };
    }

    case "course-assigned": {
      const courseId = text(payload, "courseId");
      return {
        title: "A course was assigned to you",
        // The org's name is not in the event — it carries an org id, and
        // resolving names is the accounts service's job. Saying "your
        // organisation" is honest; inventing a name would not be.
        body: "Your organisation added this course to your learning.",
        href: courseId ? `/dashboard/courses/${courseId}` : "/dashboard/courses",
      };
    }

    case "certificate": {
      const serial = text(payload, "serial");
      const courseTitle = text(payload, "courseTitle");
      return {
        title: "Certificate issued",
        body: courseTitle ? `Your certificate for ${courseTitle} is ready.` : undefined,
        // The public verification page, not the private list — this is the link
        // people actually send to somebody else.
        href: serial ? `/verify/${serial}` : "/dashboard/certificates",
      };
    }

    case "course-rejected": {
      const courseId = text(payload, "courseId");
      const reason = text(payload, "reason");
      return {
        title: "Your course needs changes",
        // The reviewer's own words, verbatim. Summarising them would throw away
        // the only part that tells the creator what to do — and requiring a
        // reason on the backend and then not showing it would make the whole
        // rule pointless.
        body: reason,
        // Straight into the builder, which is where the fixing happens.
        href: courseId ? `/courses/${courseId}` : "/courses",
      };
    }

    case "course-published": {
      const courseId = text(payload, "courseId");
      const title = text(payload, "title");
      return {
        title: "Your course is live",
        body: title ? `${title} passed review and is now published.` : "It passed review.",
        href: courseId ? `/courses/${courseId}` : "/courses",
      };
    }

    case "course-unpublished": {
      const courseId = text(payload, "courseId");
      const title = text(payload, "title");
      const reason = text(payload, "reason");
      const who = text(payload, "by") === "staff" ? "Datarango" : "Your organization";
      return {
        title: `${who} unpublished ${title ?? "your course"}`,
        // The reason verbatim, for the same reason a rejection carries one.
        body: reason ?? undefined,
        href: courseId ? `/courses/${courseId}` : "/courses",
      };
    }

    case "media-failed": {
      const error = text(payload, "error");
      return {
        title: "An upload couldn't be processed",
        // Carried through from the media module, which writes these for a
        // person ("sent as text/html but the ticket was issued for image/png").
        body: error,
        href: "/media",
      };
    }

    // The two gamification celebrations. Everything they say rides on the
    // event (see the settings inbox's copy), so neither needs a lookup.
    case "level-up": {
      const level = payload.toLevel;
      return {
        title: typeof level === "number" ? `You reached level ${level}` : "You leveled up",
        body: "Keep learning to unlock the next one.",
        href: "/dashboard/achievements",
      };
    }

    case "forum-reply":
    case "forum-mention":
    case "forum-thread":
    case "forum-moderated":
    case "forum-override":
      return forumCopy(entry.template, payload);

    // Sent by Datarango staff from the admin dashboard.
    case "broadcast": {
      const link = text(payload, "link");
      return {
        title: text(payload, "title") ?? "Message from Datarango",
        body: text(payload, "body"),
        // Only our own pages or https links: never javascript:, and "//host" is another site.
        href:
          link && ((link.startsWith("/") && !link.startsWith("//")) || link.startsWith("https://"))
            ? link
            : undefined,
      };
    }

    case "badge-earned": {
      const name = text(payload, "name");
      return {
        title: name ? `Badge earned: ${name}` : "You earned a badge",
        body: text(payload, "description"),
        href: "/dashboard/achievements",
      };
    }

    default:
      return { title: text(payload, "title") ?? text(payload, "message") ?? "New notification" };
  }
};

const MODERATION_VERB: Record<string, string> = {
  hide: "hid",
  remove: "removed",
  lock: "locked",
  unhide: "restored",
  restore: "restored",
  unlock: "unlocked",
  pin: "pinned",
  unpin: "unpinned",
  kick: "suspended you from posting in",
  ban: "banned you from posting in",
  lift: "lifted your restriction in",
};

/** Course forum notifications: each links to the thread on the course page. */
const forumCopy = (template: string, payload: Record<string, unknown>): NotificationCopy => {
  const courseId = text(payload, "courseId");
  const threadId = text(payload, "threadId");
  const course = text(payload, "courseTitle") ?? "your course";
  const thread = text(payload, "threadTitle");
  const actor = text(payload, "actorName") ?? "Someone";
  const excerpt = text(payload, "excerpt");
  const reason = text(payload, "reason");
  const href = courseId
    ? `/dashboard/courses/${courseId}?tab=discussion${threadId ? `&thread=${threadId}` : ""}`
    : undefined;

  switch (template) {
    case "forum-reply":
      return { title: `${actor} replied in “${thread ?? course}”`, body: excerpt, href };
    case "forum-mention":
      return { title: `${actor} mentioned you in “${thread ?? course}”`, body: excerpt, href };
    case "forum-thread":
      return { title: `New thread in ${course}: ${thread ?? "untitled"}`, body: excerpt, href };
    case "forum-moderated": {
      const action = text(payload, "action") ?? "";
      const verb = MODERATION_VERB[action] ?? "moderated";
      const what = ["kick", "ban", "lift"].includes(action)
        ? `the ${course} discussion`
        : `your post${thread ? ` in “${thread}”` : ""}`;
      return {
        title: `A moderator ${verb} ${what}`,
        body: reason ? `Reason: ${reason}` : undefined,
        href,
      };
    }
    default:
      return {
        title: `Staff overrode a moderation decision in ${course}`,
        body: reason ? `Reason: ${reason}` : undefined,
        href,
      };
  }
};
