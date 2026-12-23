"use client";

import { useFormatter, useTranslations } from "next-intl";
import { CheckCircle2, Circle, FileQuestion, Lock, Trophy } from "lucide-react";
import { useMemo } from "react";
import Link from "next/link";

import { Badge, Button, cn } from "@datarango/ui";
import { CourseTree, ModuleProgress, ProgressSnapshot, finalTestIdOf } from "@/hooks/learning";

/** Lessons left in a module. Zero when progress hasn't loaded — the exercise link is harmless. */
const lessonsRemaining = (progress: ModuleProgress | undefined) =>
  progress ? progress.lessonsTotal - progress.lessonsCompleted : 0;

interface Props {
  courseId: string;
  isEnrolled: boolean;
  lessonCount: number;
  progress: NoInfer<ProgressSnapshot> | undefined;
  tree: NoInfer<CourseTree>;
}

export const Syllabus = ({ courseId, isEnrolled, lessonCount, progress, tree }: Props) => {
  const t = useTranslations("syllabus");
  const tk = useTranslations("lessonKind");
  const format = useFormatter();
  const progressByModule = useMemo(
    () => new Map((progress?.modules ?? []).map((m) => [m.moduleId, m])),
    [progress],
  );
  // Lesson-level completion, which the snapshot now carries. Before it did, this
  // list could only show per-module counts and the exercise row was a label with
  // nothing behind it.
  const completedLessonIds = useMemo(
    () => new Set((progress?.modules ?? []).flatMap((m) => m.completedLessonIds)),
    [progress],
  );
  const finalTestId = finalTestIdOf(tree, progress);
  const testPassed = isEnrolled && !!progress?.finalTestPassed;
  // Passed implies open: a finished course keeps the row reachable for review.
  const testOpen = isEnrolled && (!!progress?.modulesCompleted || testPassed);
  return (
    <div>
      <div className="mb-3 flex items-baseline justify-between">
        <h2 className="font-display text-foreground text-lg font-semibold">{t("title")}</h2>
        <span className="text-foreground-muted text-sm">
          {t("counts", { modules: tree.modules.length, lessons: lessonCount })}
        </span>
      </div>
      {tree.modules.length === 0 ? (
        <p className="text-foreground-muted border-border bg-card rounded-lg border px-4 py-8 text-center text-sm">
          {t("empty")}
        </p>
      ) : (
        <div className="space-y-3">
          {tree.modules.map((module, index) => {
            const moduleProgress = progressByModule.get(module.id);
            const done = moduleProgress?.completed ?? false;

            return (
              <div className="border-border bg-card rounded-lg border" key={module.id}>
                <div className="border-border flex items-center gap-3 border-b px-4 py-3">
                  {done ? (
                    <CheckCircle2 className="text-success size-4 shrink-0" />
                  ) : (
                    <Circle className="text-foreground-muted size-4 shrink-0" />
                  )}
                  <span className="text-foreground-muted w-6 shrink-0 text-xs tabular-nums">
                    {format.number(index + 1, { minimumIntegerDigits: 2 })}
                  </span>
                  <h3 className="text-foreground min-w-0 flex-1 truncate text-sm font-medium">
                    {module.title}
                  </h3>
                  {moduleProgress && (
                    <span className="text-foreground-muted text-xs">
                      {t("progress", {
                        done: moduleProgress.lessonsCompleted,
                        total: moduleProgress.lessonsTotal,
                      })}
                    </span>
                  )}
                </div>
                <ul className="px-4 py-2">
                  {module.lessons.map((lesson) => {
                    const lessonDone = completedLessonIds.has(lesson.id);
                    return (
                      <li className="flex items-center gap-3 py-1.5 text-sm" key={lesson.id}>
                        {isEnrolled ? (
                          lessonDone ? (
                            <CheckCircle2
                              className="text-success size-3.5 shrink-0"
                              aria-label={t("completed")}
                            />
                          ) : (
                            <Circle className="text-foreground-muted size-3.5 shrink-0" />
                          )
                        ) : (
                          // Not a hollow circle for a guest: an empty tick reads
                          // as "not done yet", which is a claim about a learner
                          // who has not started the course at all.
                          <span className="size-3.5 shrink-0" />
                        )}
                        <Badge variant="ghost" className="w-16 justify-center">
                          {tk(lesson.kind)}
                        </Badge>
                        <span
                          className={cn(
                            "min-w-0 flex-1 truncate",
                            lessonDone && "text-foreground-muted",
                          )}
                        >
                          {lesson.title}
                        </span>
                        {isEnrolled ? (
                          <Button asChild size="sm" variant="ghost">
                            <Link href={`/dashboard/courses/${courseId}/lessons/${lesson.id}`}>
                              {lessonDone ? t("review") : t("open")}
                            </Link>
                          </Button>
                        ) : (
                          <Lock
                            className="text-foreground-muted size-3.5"
                            aria-label={t("enroll")}
                          />
                        )}
                      </li>
                    );
                  })}
                  {/* This row used to be a dead label. The exercise is the only
                      thing standing between a finished set of lessons and a
                      completed module, so it needs the same affordance the
                      lessons have — and it says why when it isn't takeable yet
                      rather than looking like an oversight. */}
                  <li
                    className={cn(
                      "text-foreground-muted flex items-center gap-3 py-1.5 text-sm",
                      !module.exerciseId && "opacity-60",
                    )}
                  >
                    {isEnrolled && moduleProgress?.exercisePassed ? (
                      <CheckCircle2
                        className="text-success size-3.5 shrink-0"
                        aria-label={t("passed")}
                      />
                    ) : isEnrolled ? (
                      <Circle className="text-foreground-muted size-3.5 shrink-0" />
                    ) : (
                      <span className="size-3.5 shrink-0" />
                    )}
                    <Badge variant="outline" className="w-16 justify-center">
                      {t("exercise")}
                    </Badge>
                    <span className="flex min-w-0 flex-1 items-center gap-1.5 truncate">
                      <FileQuestion className="size-3.5 shrink-0" />
                      {t("exerciseTitle")}
                    </span>
                    {isEnrolled && module.exerciseId ? (
                      lessonsRemaining(moduleProgress) > 0 ? (
                        <span className="shrink-0 text-xs">
                          {t("toGo", { count: lessonsRemaining(moduleProgress) })}
                        </span>
                      ) : (
                        <Button asChild size="sm" variant="ghost">
                          <Link
                            href={`/dashboard/courses/${courseId}/modules/${module.id}/exercise`}
                          >
                            {moduleProgress?.exercisePassed ? t("review") : t("takeIt")}
                          </Link>
                        </Button>
                      )
                    ) : (
                      !isEnrolled && <Lock className="size-3.5 shrink-0" aria-label={t("enroll")} />
                    )}
                  </li>
                </ul>
              </div>
            );
          })}
          {/* The last gate, after every module: passing it is what completes
              the course, so it sits in the list where the learner will reach
              it and says when it opens rather than appearing from nowhere. */}
          {finalTestId && (
            <div className="border-border bg-card text-foreground-muted flex items-center gap-3 rounded-lg border px-4 py-3 text-sm">
              {testPassed ? (
                <CheckCircle2 className="text-success size-4 shrink-0" aria-label={t("passed")} />
              ) : isEnrolled ? (
                <Circle className="text-foreground-muted size-4 shrink-0" />
              ) : (
                <span className="size-4 shrink-0" />
              )}
              <Badge variant="outline" className="w-16 justify-center">
                {t("test")}
              </Badge>
              <span className="text-foreground flex min-w-0 flex-1 items-center gap-1.5 truncate font-medium">
                <Trophy className="text-foreground-muted size-3.5 shrink-0" />
                {t("testTitle")}
              </span>
              {!isEnrolled ? (
                <Lock className="size-3.5 shrink-0" aria-label={t("enroll")} />
              ) : testOpen ? (
                <Button asChild size="sm" variant="ghost">
                  <Link href={`/dashboard/courses/${courseId}/test`}>
                    {testPassed ? t("review") : t("takeIt")}
                  </Link>
                </Button>
              ) : (
                <span className="flex shrink-0 items-center gap-1.5 text-xs">
                  <Lock className="size-3.5 shrink-0" />
                  {t("testLocked")}
                </span>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
