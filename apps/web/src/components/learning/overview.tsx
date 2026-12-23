"use client";

import { useTranslations } from "next-intl";
import {
  AppWindow,
  BookOpen,
  Check,
  Clapperboard,
  FileQuestion,
  FileText,
  NotebookPen,
  Presentation,
  Users,
  Volume2,
} from "lucide-react";
import { useMemo } from "react";

import { DifficultyBadge, Markdown } from "@datarango/ui";
import {
  finalTestIdOf,
  type CourseTree,
  type LessonKind,
  type ProgressSnapshot,
} from "@/hooks/learning";

const KIND_ICON: Record<LessonKind, typeof FileText> = {
  video: Clapperboard,
  text: FileText,
  audio: Volume2,
  quiz: FileQuestion,
  notebook: NotebookPen,
  slides: Presentation,
  external: AppWindow,
};

// Order the breakdown reads in, rather than whatever order the kinds happen to
// appear in the course.
const KIND_ORDER: LessonKind[] = [
  "video",
  "text",
  "audio",
  "slides",
  "notebook",
  "external",
  "quiz",
];

/**
 * Where Continue goes: the first lesson not yet completed, in the same order
 * the lesson player's next/previous uses. With everything done (a course can be
 * all-lessons-done and still incomplete, since module exercises are a separate
 * gate) it offers the first lesson for a re-read.
 */
/** Where "continue" should take a learner, in course order. */
export type ResumeTarget =
  | { kind: "lesson"; id: string; title: string; href: string }
  | { kind: "exercise"; moduleId: string; title: string; href: string }
  | { kind: "test"; title: string; href: string };

/**
 * The next piece of unfinished work: the first lesson not yet done, or — once
 * a module's lessons are all done — that module's exercise if it isn't passed.
 * Modules are walked in order, so an exercise blocking module 1 comes before
 * lessons in module 2, which is the order completion actually needs. With
 * every module complete, a course that has an end-of-course test still owes it,
 * so that is where it goes next.
 *
 * A finished course has nothing left, so it resumes at the first lesson for
 * review. Falling back to the first lesson while an exercise is still owed was
 * what sent learners round in a circle.
 */
export const useResumeTarget = (
  courseId: string,
  tree: CourseTree | undefined,
  progress: ProgressSnapshot | undefined,
) => {
  const t = useTranslations("overview");
  const testTitle = t("finalTest");
  return useMemo<ResumeTarget | undefined>(() => {
    const first = tree?.modules.flatMap((mod) => mod.lessons)[0];
    const asLesson = (lesson: { id: string; title: string }): ResumeTarget => ({
      kind: "lesson",
      id: lesson.id,
      title: lesson.title,
      href: `/dashboard/courses/${courseId}/lessons/${lesson.id}`,
    });
    if (!tree || !first) return undefined;
    if (!progress || progress.completed) return asLesson(first);

    const done = new Set(progress.modules.flatMap((m) => m.completedLessonIds));
    for (const mod of tree.modules) {
      const lesson = mod.lessons.find((l) => !done.has(l.id));
      if (lesson) return asLesson(lesson);
      const passed = progress.modules.find((m) => m.moduleId === mod.id)?.exercisePassed;
      if (mod.exerciseId && !passed) {
        return {
          kind: "exercise",
          moduleId: mod.id,
          title: `${mod.title}: exercise`,
          href: `/dashboard/courses/${courseId}/modules/${mod.id}/exercise`,
        };
      }
    }
    if (finalTestIdOf(tree, progress) && !progress.finalTestPassed) {
      return { kind: "test", title: testTitle, href: `/dashboard/courses/${courseId}/test` };
    }
    return asLesson(first);
  }, [courseId, tree, progress, testTitle]);
};

interface Props {
  tree: NoInfer<CourseTree>;
}

export const Overview = ({ tree }: Props) => {
  const t = useTranslations("overview");
  const td = useTranslations("difficulty");
  // Same flattening the lesson player uses, so "continue" lands on the lesson
  // its own next/previous navigation would agree with.
  const ordered = useMemo(() => tree.modules.flatMap((mod) => mod.lessons), [tree]);

  const kindCounts = useMemo(() => {
    const counts = new Map<LessonKind, number>();
    for (const lesson of ordered) counts.set(lesson.kind, (counts.get(lesson.kind) ?? 0) + 1);
    return counts;
  }, [ordered]);

  const exerciseCount = tree.modules.filter((mod) => mod.exerciseId).length;

  const course = tree.course;

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 text-sm">
        <span className="text-foreground-muted">{td("label")}</span>
        <DifficultyBadge value={course.difficulty} />
      </div>
      {/* The description the creator wrote, ahead of the structural counts:
          somebody deciding whether to take a course wants to know what it
          teaches before they know how many videos it has. Each section renders
          only when it has content — a course with no overview shows the same
          page it always did rather than a row of empty headings. */}
      {course.learningOutcomes.length > 0 && (
        <div className="border-border bg-card rounded-lg border p-4">
          <h3 className="text-foreground text-sm font-medium">{t("outcomes")}</h3>
          <ul className="mt-3 grid gap-2 sm:grid-cols-2">
            {course.learningOutcomes.map((outcome) => (
              <li className="flex items-start gap-2.5 text-sm" key={outcome}>
                <Check className="text-primary mt-0.5 size-4 shrink-0" />
                <span className="text-foreground-muted">{outcome}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {course.overview && (
        <div className="border-border bg-card rounded-lg border p-4">
          <h3 className="text-foreground text-sm font-medium">{t("about")}</h3>
          <div className="mt-3">
            <Markdown>{course.overview}</Markdown>
          </div>
        </div>
      )}

      {(course.prerequisites.length > 0 || course.targetAudience) && (
        <div className="grid gap-3 sm:grid-cols-2">
          {course.prerequisites.length > 0 && (
            <div className="border-border bg-card rounded-lg border p-4">
              <h3 className="text-foreground text-sm font-medium">{t("prerequisites")}</h3>
              <ul className="mt-3 space-y-2">
                {course.prerequisites.map((prerequisite) => (
                  <li className="flex items-start gap-2.5 text-sm" key={prerequisite}>
                    <BookOpen className="text-foreground-muted mt-0.5 size-4 shrink-0" />
                    <span className="text-foreground-muted">{prerequisite}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {course.targetAudience && (
            <div className="border-border bg-card rounded-lg border p-4">
              <h3 className="text-foreground text-sm font-medium">{t("audience")}</h3>
              <p className="text-foreground-muted mt-3 flex items-start gap-2.5 text-sm">
                <Users className="text-foreground-muted mt-0.5 size-4 shrink-0" />
                <span>{course.targetAudience}</span>
              </p>
            </div>
          )}
        </div>
      )}

      {ordered.length > 0 && (
        <div className="border-border bg-card rounded-lg border p-4">
          <h3 className="text-foreground text-sm font-medium">{t("inside")}</h3>
          <ul className="mt-3 space-y-2">
            {KIND_ORDER.filter((kind) => kindCounts.has(kind)).map((kind) => {
              const count = kindCounts.get(kind) ?? 0;
              const Icon = KIND_ICON[kind];
              return (
                <li className="flex items-center gap-2.5 text-sm" key={kind}>
                  <Icon className="text-foreground-muted size-4 shrink-0" />
                  <span className="text-foreground-muted">
                    {t.rich(`kinds.${kind}`, {
                      count,
                      n: (chunks) => <span className="text-foreground mono-data">{chunks}</span>,
                    })}
                  </span>
                </li>
              );
            })}
            {exerciseCount > 0 && (
              <li className="flex items-center gap-2.5 text-sm">
                <FileQuestion className="text-foreground-muted size-4 shrink-0" />
                <span className="text-foreground-muted">
                  {t.rich("exercises", {
                    count: exerciseCount,
                    n: (chunks) => <span className="text-foreground mono-data">{chunks}</span>,
                  })}
                </span>
              </li>
            )}
          </ul>
        </div>
      )}

      {ordered.length === 0 && (
        <p className="text-foreground-muted border-border bg-card rounded-lg border px-4 py-8 text-center text-sm">
          {t("empty")}
        </p>
      )}
    </div>
  );
};
