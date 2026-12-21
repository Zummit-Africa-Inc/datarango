import { BUSINESS } from "./business";
import type { LegalDoc } from "./types";

const { support } = BUSINESS.emails;

export const ACCESSIBILITY_STATEMENT: LegalDoc = {
  updated: "2026-12-21",
  intro: `Datarango should work for everyone who wants to learn data skills, including people who use screen readers, keyboards, magnification, captions or other assistive technology. This statement explains what we do, where we know we fall short, and how to tell us about a problem.`,
  sections: [
    {
      id: "standard",
      heading: "Our goal",
      blocks: [
        `We aim to meet the Web Content Accessibility Guidelines (WCAG) 2.2 at level AA across our website, web apps and mobile apps.`,
      ],
    },
    {
      id: "measures",
      heading: "What we do",
      blocks: [
        {
          list: [
            `Pages use proper headings, landmarks and labels, and work with a keyboard, with a visible focus indicator.`,
            `Form fields have labels, errors are announced, and buttons say what they do.`,
            `Text and controls are designed for sufficient color contrast in both light and dark themes.`,
            `Images that carry meaning have text alternatives.`,
            `The interface is available in several languages, including right-to-left Arabic.`,
            `We check pages with automated accessibility tests and fix what they find.`,
          ],
        },
      ],
    },
    {
      id: "limitations",
      heading: "Known limitations",
      blocks: [
        {
          list: [
            `Course content is written by creators. Some videos may not yet have captions or transcripts, and some images in lessons may not have descriptions. We ask creators to provide them.`,
            `Notebook output, such as charts produced by code, may not be fully described to screen readers.`,
            `Videos and slides embedded from other services use those services' players, whose accessibility we do not control.`,
            `Proctored quizzes require full screen, which may conflict with some assistive tools. If this affects you, contact the quiz owner or us before starting.`,
          ],
        },
      ],
    },
    {
      id: "feedback",
      heading: "Tell us about a problem",
      blocks: [
        `If you find something you cannot use, or you need content in another format, email [${support}](mailto:${support}) with "Accessibility" in the subject, the page address and what happened. We aim to reply within 5 business days.`,
      ],
    },
  ],
};
