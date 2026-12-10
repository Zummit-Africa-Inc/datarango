import type { AccentToken } from "@datarango/ui";

/**
 * Marketing imagery and social proof.
 *
 * Photos are free Unsplash stock (credits in
 * `apps/web/public/assets/marketing/CREDITS.md`) until we have photos of real
 * Datarango learners — swap them here. Instructors and testimonials must be
 * real people who agreed to appear; those lists stay empty (and their
 * sections hidden) until then. Nothing here is ever invented.
 */

/** Each photo's description for screen readers, by key, in the `photos` messages. */
export type PhotoAlt =
  | "campus"
  | "laptop"
  | "analyst"
  | "professional"
  | "graduate"
  | "coding"
  | "studying"
  | "earning"
  | "team"
  | "lecture"
  | "training"
  | "colleagues"
  | "pair"
  | "monitor";

export interface Photo {
  src: string;
  /** What the photo shows, for screen readers: `t(`photos.${alt}`)`. */
  alt: PhotoAlt;
}

export interface HeroPhoto extends Photo {
  accent: AccentToken;
}

export interface Instructor {
  name: string;
  role: string;
  photo: string;
  courseCount: number;
  accent: AccentToken;
}

export interface Testimonial {
  quote: string;
  name: string;
  /** Role and company, e.g. "Data Analyst, Paystack". */
  role: string;
  photo?: string;
}

const img = (file: string) => `/assets/marketing/${file}`;

/** The hero's five staggered cards, left to right. */
export const HERO_PHOTOS: HeroPhoto[] = [
  {
    src: img("student-campus.jpg"),
    alt: "campus",
    accent: "amber",
  },
  {
    src: img("learner-laptop.jpg"),
    alt: "laptop",
    accent: "violet",
  },
  {
    src: img("analyst-tablet.jpg"),
    alt: "analyst",
    accent: "sky",
  },
  {
    src: img("professional-laptop.jpg"),
    alt: "professional",
    accent: "lime",
  },
  {
    src: img("graduate.jpg"),
    alt: "graduate",
    accent: "rose",
  },
];

/** Photos for the value-proposition rows and the teams section. */
export const PHOTOS = {
  coding: {
    src: img("developer-coding.jpg"),
    alt: "coding",
  },
  studying: {
    src: img("learner-notes.jpg"),
    alt: "studying",
  },
  analyst: {
    src: img("analyst-tablet.jpg"),
    alt: "analyst",
  },
  earning: {
    src: img("learner-smiling.jpg"),
    alt: "earning",
  },
  team: {
    src: img("team-table.jpg"),
    alt: "team",
  },
  lecture: {
    src: img("students-lecture.jpg"),
    alt: "lecture",
  },
  training: {
    src: img("team-training.jpg"),
    alt: "training",
  },
  colleagues: {
    src: img("colleagues-laptop.jpg"),
    alt: "colleagues",
  },
  pair: {
    src: img("pair-laptop.jpg"),
    alt: "pair",
  },
  monitor: {
    src: img("analyst-monitor.jpg"),
    alt: "monitor",
  },
  campus: {
    src: img("student-campus.jpg"),
    alt: "campus",
  },
  laptop: {
    src: img("learner-laptop.jpg"),
    alt: "laptop",
  },
  professional: {
    src: img("professional-laptop.jpg"),
    alt: "professional",
  },
  graduate: {
    src: img("graduate.jpg"),
    alt: "graduate",
  },
} satisfies Record<string, Photo>;

export const INSTRUCTORS: Instructor[] = [];

export const TESTIMONIALS: Testimonial[] = [];
