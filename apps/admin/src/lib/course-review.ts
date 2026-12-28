import { parsePrices } from "@datarango/ui";

import type { ReviewCoursePrice, ReviewCourseTree, ReviewLesson } from "@/hooks/review";

const text = (value?: string | null) => (value ?? "").trim();

/** What a learner would find missing, if anything. Linked media counts as attached. */
export const missingContent = (lesson: ReviewLesson): string | null => {
  switch (lesson.kind) {
    case "text":
      return text(lesson.body) ? null : "Empty article";
    case "video":
      return lesson.muxPlaybackId || lesson.videoUrl ? null : "No video attached";
    case "audio":
      return lesson.muxPlaybackId || lesson.audioUrl ? null : "No audio attached";
    case "quiz":
      return lesson.quizId ? null : "No quiz chosen";
    case "slides":
      return lesson.slidesUrl ? null : "No slides linked";
    case "external":
      return lesson.externalUrl ? null : "No link";
    case "notebook":
      return lesson.notebookTemplateId ? null : "No notebook";
    default:
      return null;
  }
};

/**
 * The course's cash prices. The listing (`pricesJson`) is only written while
 * the course is unpublished, and studio keeps the price itself in the wallet,
 * so a course can be paid with an empty listing. Reading the listing alone
 * is what showed paid courses as free here.
 */
export const effectivePrices = (
  tree: ReviewCourseTree,
  wallet: ReviewCoursePrice | null | undefined,
) => {
  const listed = parsePrices(tree.course.pricesJson) ?? [];
  if (listed.length > 0) return listed;
  if (wallet?.enabled && wallet.amountMinor && wallet.currency) {
    return [{ currency: wallet.currency, amountMinor: wallet.amountMinor }];
  }
  return [];
};

/** Paid in cash, in tokens, or both. */
export const isPaid = (tree: ReviewCourseTree, wallet: ReviewCoursePrice | null | undefined) =>
  effectivePrices(tree, wallet).length > 0 || (!!wallet?.enabled && wallet.tokenPrice > 0);

/** Things that would make a learner's experience broken, gathered from every section. */
export const blockersOf = (tree: ReviewCourseTree) => {
  const list: string[] = [];
  if (!tree.course.summary.trim()) list.push("The course has no one-line summary.");
  if (!tree.course.learningOutcomes?.length) list.push("No learning outcomes are listed.");
  if (tree.modules.length === 0) list.push("There are no modules.");
  tree.modules.forEach((m, i) => {
    if (m.lessons.length === 0) list.push(`Module ${i + 1} (${m.title}) has no lessons.`);
    m.lessons.forEach((l) => {
      const missing = missingContent(l);
      if (missing) list.push(`${l.title}: ${missing.toLowerCase()}.`);
    });
  });
  return list;
};
