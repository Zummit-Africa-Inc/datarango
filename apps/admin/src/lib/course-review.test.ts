import { describe, expect, it } from "vitest";

import type { ReviewCoursePrice, ReviewCourseTree, ReviewLesson } from "@/hooks/review";

import { blockersOf, effectivePrices, isPaid, missingContent } from "./course-review";

const lesson = (extra: Partial<ReviewLesson>): ReviewLesson => ({
  id: "l1",
  moduleId: "m1",
  position: 0,
  kind: "text",
  title: "Intro",
  muxPlaybackId: null,
  ...extra,
});
const tree = (
  course: Partial<ReviewCourseTree["course"]> = {},
  modules: Partial<ReviewCourseTree["modules"][number]>[] = [],
) =>
  ({
    course: { id: "c1", summary: "One line", learningOutcomes: ["Read a chart"], ...course },
    version: null,
    modules,
  }) as unknown as ReviewCourseTree;
const wallet = (extra: Partial<ReviewCoursePrice> = {}): ReviewCoursePrice => ({
  courseId: "c1",
  tokenPrice: 0,
  currency: null,
  amountMinor: null,
  enabled: true,
  ...extra,
});

describe("what a course costs", () => {
  it("uses the wallet's price when the listing is empty, so a paid course is not shown as free", () => {
    const price = wallet({ currency: "NGN", amountMinor: 500_000 });
    expect(effectivePrices(tree({ pricesJson: "[]" }), price)).toEqual([
      { currency: "NGN", amountMinor: 500_000 },
    ]);
    expect(isPaid(tree({ pricesJson: "[]" }), price)).toBe(true);
  });

  it("prefers the listing when it has a price", () => {
    expect(
      effectivePrices(
        tree({ pricesJson: '[{"currency":"USD","amountMinor":900}]' }),
        wallet({ currency: "NGN", amountMinor: 500_000 }),
      ),
    ).toEqual([{ currency: "USD", amountMinor: 900 }]);
  });

  it("ignores a price that is switched off", () => {
    const off = wallet({ enabled: false, currency: "NGN", amountMinor: 1, tokenPrice: 50 });
    expect(isPaid(tree(), off)).toBe(false);
  });

  it("counts a course sold only for tokens as paid", () => {
    expect(isPaid(tree(), wallet({ tokenPrice: 50 }))).toBe(true);
    expect(isPaid(tree(), null)).toBe(false);
  });
});

describe("missingContent", () => {
  it("wants something to read, watch, hear or open for each kind of lesson", () => {
    expect(missingContent(lesson({ kind: "text", body: "  " }))).toBe("Empty article");
    expect(missingContent(lesson({ kind: "video" }))).toBe("No video attached");
    expect(missingContent(lesson({ kind: "audio" }))).toBe("No audio attached");
    expect(missingContent(lesson({ kind: "quiz" }))).toBe("No quiz chosen");
    expect(missingContent(lesson({ kind: "slides" }))).toBe("No slides linked");
    expect(missingContent(lesson({ kind: "external" }))).toBe("No link");
    expect(missingContent(lesson({ kind: "notebook" }))).toBe("No notebook");
  });

  it("accepts an uploaded or a linked video", () => {
    expect(missingContent(lesson({ kind: "video", muxPlaybackId: "p" }))).toBeNull();
    expect(missingContent(lesson({ kind: "video", videoUrl: "https://x.test/v" }))).toBeNull();
  });
});

describe("blockersOf", () => {
  it("finds nothing wrong with a complete course", () => {
    expect(blockersOf(tree({}, [{ title: "One", lessons: [lesson({ body: "Hello" })] }]))).toEqual(
      [],
    );
  });

  it("names every gap, module by module", () => {
    expect(
      blockersOf(
        tree({ summary: " ", learningOutcomes: [] }, [
          { title: "One", lessons: [] },
          { title: "Two", lessons: [lesson({ kind: "quiz", title: "Check" })] },
        ]),
      ),
    ).toEqual([
      "The course has no one-line summary.",
      "No learning outcomes are listed.",
      "Module 1 (One) has no lessons.",
      "Check: no quiz chosen.",
    ]);
    expect(blockersOf(tree())).toEqual(["There are no modules."]);
  });
});
