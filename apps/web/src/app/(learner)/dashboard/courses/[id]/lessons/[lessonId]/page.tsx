"use client";

import { FLAGS, useFlag } from "@datarango/api";
import { useFormatter, useTranslations } from "next-intl";
import { useParams, useRouter } from "next/navigation";
import { SignedPlayer } from "@datarango/media";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AppWindow,
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  Clapperboard,
  FileQuestion,
  FileText,
  HelpCircle,
  Link2,
  Lock,
  NotebookPen,
  Paperclip,
  Pause,
  Presentation,
  Volume2,
} from "lucide-react";

import {
  Badge,
  Button,
  EmbedConsent,
  EmptyState,
  Markdown,
  Skeleton,
  SteppedProgress,
  cn,
  embedProviderName,
} from "@datarango/ui";
import { LastAttemptReview, QuizRunner } from "@/components/learning/quiz-runner";
import { StudyHelper } from "@/components/learning/study-helper";
import {
  useCompleteLesson,
  useCourseProgress,
  useCourseTree,
  useMyEnrollments,
  type CourseTree,
  type Lesson,
  type ProgressSnapshot,
} from "@/hooks/learning";
import { embedUrl, slidesEmbedUrl } from "@/lib/media-embed";

/** Course view (§7.4): the lesson in the main column, progress and curriculum in the rail. */
export default function LessonPlayerPage() {
  const t = useTranslations("lesson");
  const params = useParams<{ id: string; lessonId: string }>();
  const courseId = params.id;
  const lessonId = params.lessonId;
  const router = useRouter();
  const studyHelperOn = useFlag(FLAGS.studyHelper);

  const { data: tree, isLoading } = useCourseTree(courseId);
  const { data: enrollments } = useMyEnrollments();

  const enrollment = useMemo(
    () => (enrollments?.enrollments ?? []).find((e) => e.courseId === courseId),
    [enrollments, courseId],
  );

  const { data: progress } = useCourseProgress(courseId, !!enrollment);
  const completeLesson = useCompleteLesson(courseId);

  // Every lesson this learner has finished, flattened across modules.
  const completedLessonIds = useMemo(
    () => new Set((progress?.modules ?? []).flatMap((m) => m.completedLessonIds)),
    [progress],
  );

  // A flat ordered list is what "next lesson" needs; lessons run continuously
  // across module boundaries.
  const ordered = useMemo(
    () =>
      (tree?.modules ?? []).flatMap((module) =>
        module.lessons.map((lesson) => ({
          lesson,
          moduleId: module.id,
          moduleTitle: module.title,
        })),
      ),
    [tree],
  );

  const index = ordered.findIndex((entry) => entry.lesson.id === lessonId);
  const current = index >= 0 ? ordered[index] : undefined;
  const next = index >= 0 ? ordered[index + 1] : undefined;

  if (isLoading) return <Skeleton skeleton="page" />;

  if (!tree || !current) {
    return (
      <EmptyState
        icon={BookOpen}
        title={t("notFound")}
        hint={t("notFoundHint")}
        action={
          <Button asChild variant="outline">
            <Link href={`/dashboard/courses/${courseId}`}>{t("backToCourse")}</Link>
          </Button>
        }
      />
    );
  }

  if (!enrollment) {
    return (
      <EmptyState
        icon={Lock}
        title={current.lesson.title}
        hint={t("enrollHint")}
        action={
          <Button asChild>
            <Link href={`/dashboard/courses/${courseId}`}>{t("goToCourse")}</Link>
          </Button>
        }
      />
    );
  }

  const moduleProgress = progress?.modules.find((m) => m.moduleId === current.moduleId);
  const courseModule = tree.modules.find((m) => m.id === current.moduleId);
  // A finished course is open for review: everything reads and plays, but
  // nothing graded or recorded is offered again.
  const courseDone = !!progress?.completed || !!enrollment.completedAt;
  const lessonDone = completedLessonIds.has(current.lesson.id);
  const isQuiz = current.lesson.kind === "quiz";

  /**
   * After a lesson is marked done, go straight on to what's next: the module's
   * exercise once its lessons are all done and it isn't passed yet, otherwise
   * the next lesson, otherwise back to the course.
   */
  const moveOn = (after: ProgressSnapshot) => {
    const mp = after.modules.find((m) => m.moduleId === current.moduleId);
    if (
      courseModule?.exerciseId &&
      mp &&
      mp.lessonsCompleted >= mp.lessonsTotal &&
      !mp.exercisePassed
    ) {
      router.push(`/dashboard/courses/${courseId}/modules/${current.moduleId}/exercise`);
    } else if (next) {
      router.push(`/dashboard/courses/${courseId}/lessons/${next.lesson.id}`);
    } else {
      router.push(`/dashboard/courses/${courseId}`);
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
      <div className="min-w-0 space-y-5">
        <div>
          <Link
            href={`/dashboard/courses/${courseId}`}
            className="text-foreground-muted hover:text-foreground inline-flex items-center gap-1 text-sm transition-colors"
          >
            <ArrowLeft className="size-3.5 rtl:rotate-180" />
            {tree.course.title}
          </Link>
          <p className="text-primary-soft-foreground mt-3 text-xs font-semibold tracking-[0.06em] uppercase">
            {t("position", { module: current.moduleTitle, n: index + 1, total: ordered.length })}
          </p>
          <h1 className="font-display text-foreground mt-1 text-2xl leading-tight font-semibold tracking-tight sm:text-3xl">
            {current.lesson.title}
          </h1>
        </div>

        {courseDone && (
          <div className="border-border bg-success-soft text-success flex items-start gap-3 rounded-lg border p-4 text-sm">
            <BadgeCheck className="mt-0.5 size-4 shrink-0" />
            <p>{t("courseDoneNote")}</p>
          </div>
        )}

        <LessonBody
          key={current.lesson.id}
          lesson={current.lesson}
          courseId={courseId}
          courseVersionId={enrollment.courseVersionId}
          quizClosed={isQuiz && (lessonDone || courseDone)}
          courseDone={courseDone}
        />
        {/* A quiz lesson is completed by passing it, not by asserting you are
            done with it: the runner's own submission advances progress. Its
            footer appears once there's nothing left to do here. */}
        {(!isQuiz || lessonDone || courseDone) && (
          <LessonFooter
            courseId={courseId}
            completed={lessonDone}
            courseDone={courseDone}
            isQuiz={isQuiz}
            pending={completeLesson.isPending}
            onComplete={() =>
              completeLesson.mutate({ lessonId: current.lesson.id }, { onSuccess: moveOn })
            }
            next={next}
            moduleId={current.moduleId}
            moduleLessonsDone={
              !!moduleProgress && moduleProgress.lessonsCompleted === moduleProgress.lessonsTotal
            }
            exercisePassed={moduleProgress?.exercisePassed ?? false}
            hasExercise={!!tree.modules.find((m) => m.id === current.moduleId)?.exerciseId}
          />
        )}
      </div>

      <aside className="space-y-4 lg:sticky lg:top-0 lg:max-h-[calc(100dvh-8rem)] lg:self-start lg:overflow-y-auto lg:overscroll-contain">
        <section className="border-border bg-card space-y-3 rounded-lg border p-4">
          <h2 className="font-display text-foreground text-sm font-semibold">
            {t("studyProgress")}
          </h2>
          <SteppedProgress
            value={progress?.completed ? 100 : (progress?.percentComplete ?? 0)}
            label={t("percentComplete", { percent: progress?.percentComplete ?? 0 })}
          />
        </section>
        {studyHelperOn && <StudyHelper courseId={courseId} lessonId={lessonId} />}
        <Curriculum
          courseId={courseId}
          tree={tree}
          lessonId={lessonId}
          currentModuleId={current.moduleId}
          progress={progress}
          completedLessonIds={completedLessonIds}
        />
      </aside>
    </div>
  );
}

/* -------------------------------- curriculum -------------------------------- */

const KIND_ICON = {
  video: Clapperboard,
  audio: Volume2,
  quiz: HelpCircle,
  text: FileText,
  notebook: NotebookPen,
  slides: Presentation,
  external: AppWindow,
} as const;

/**
 * Curriculum rail (§7.4). The current lesson's module starts open (the old
 * rail started with every module shut, hiding where you were). Rows show the
 * lesson type, or a tick once done; the current row is filled primary with a
 * pause glyph. A module stays locked until the one before it is complete, and
 * its exercise is marked Required because it gates the module.
 */
const Curriculum = ({
  courseId,
  tree,
  lessonId,
  currentModuleId,
  progress,
  completedLessonIds,
}: {
  courseId: string;
  tree: CourseTree;
  lessonId: string;
  currentModuleId: string;
  progress: ProgressSnapshot | undefined;
  completedLessonIds: Set<string>;
}) => {
  const t = useTranslations("lesson.curriculum");
  const format = useFormatter();
  const [open, setOpen] = useState<Set<string>>(() => new Set([currentModuleId]));

  // Moving to a lesson in another module opens that module too.
  useEffect(() => {
    setOpen((prev) => (prev.has(currentModuleId) ? prev : new Set(prev).add(currentModuleId)));
  }, [currentModuleId]);

  const toggle = (moduleId: string) =>
    setOpen((prev) => {
      const next = new Set(prev);
      if (next.has(moduleId)) next.delete(moduleId);
      else next.add(moduleId);
      return next;
    });

  return (
    <nav aria-label={t("title")} className="border-border bg-card rounded-lg border p-2">
      <h2 className="font-display text-foreground px-2 pt-2 pb-1 text-sm font-semibold">
        {t("title")}
      </h2>
      <ol className="space-y-1">
        {tree.modules.map((mod, modIndex) => {
          const modProgress = progress?.modules.find((m) => m.moduleId === mod.id);
          const prevModule = modIndex > 0 ? tree.modules[modIndex - 1] : undefined;
          const prevProgress = prevModule
            ? progress?.modules.find((m) => m.moduleId === prevModule.id)
            : undefined;
          const isLocked = !!prevModule && !!progress && !prevProgress?.completed;
          const isOpen = open.has(mod.id) && !isLocked;
          const panelId = `module-${mod.id}`;

          return (
            <li key={mod.id}>
              <button
                type="button"
                aria-expanded={isOpen}
                aria-controls={panelId}
                disabled={isLocked}
                onClick={() => toggle(mod.id)}
                className="hover:bg-muted focus-visible:ring-ring flex w-full items-center gap-2 rounded-md px-2 py-2 text-start outline-none focus-visible:ring-2 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <span className="min-w-0 flex-1">
                  <span className="text-foreground-muted block text-[0.6875rem] font-medium tracking-[0.06em] uppercase">
                    {t("module", { n: modIndex + 1 })}
                  </span>
                  <span className="text-foreground block truncate text-sm font-medium">
                    {mod.title}
                  </span>
                </span>
                {modProgress && (
                  <span className="text-foreground-muted font-mono text-xs tabular-nums">
                    {t("count", {
                      done: format.number(modProgress.lessonsCompleted),
                      total: format.number(modProgress.lessonsTotal),
                    })}
                  </span>
                )}
                {isLocked ? (
                  <Lock
                    aria-label={t("locked")}
                    className="text-foreground-subtle size-4 shrink-0"
                  />
                ) : (
                  <ChevronDown
                    aria-hidden="true"
                    className={cn(
                      "text-foreground-subtle size-4 shrink-0 transition-transform",
                      isOpen && "rotate-180",
                    )}
                  />
                )}
              </button>
              {isOpen && (
                <ul id={panelId} className="space-y-0.5 pt-0.5 pb-1">
                  {mod.lessons.map((lesson) => {
                    const isActive = lesson.id === lessonId;
                    const isDone = completedLessonIds.has(lesson.id);
                    const Icon = isActive ? Pause : isDone ? CheckCircle2 : KIND_ICON[lesson.kind];
                    return (
                      <li key={lesson.id}>
                        <Link
                          href={`/dashboard/courses/${courseId}/lessons/${lesson.id}`}
                          aria-current={isActive ? "page" : undefined}
                          className={cn(
                            "focus-visible:ring-ring flex items-center gap-2.5 rounded-md px-2 py-2 text-sm outline-none focus-visible:ring-2",
                            isActive
                              ? "bg-primary text-primary-foreground font-medium"
                              : "hover:bg-muted text-foreground",
                          )}
                        >
                          <Icon
                            aria-hidden="true"
                            className={cn(
                              "size-4 shrink-0",
                              !isActive && (isDone ? "text-success" : "text-foreground-subtle"),
                            )}
                          />
                          <span
                            className={cn(
                              "truncate",
                              isDone && !isActive && "text-foreground-muted",
                            )}
                          >
                            {lesson.title}
                          </span>
                          {isDone && !isActive && <span className="sr-only">{t("completed")}</span>}
                        </Link>
                      </li>
                    );
                  })}
                  {mod.exerciseId && (
                    <li>
                      <Link
                        href={`/dashboard/courses/${courseId}/modules/${mod.id}/exercise`}
                        className="hover:bg-muted focus-visible:ring-ring flex items-center gap-2.5 rounded-md px-2 py-2 text-sm outline-none focus-visible:ring-2"
                      >
                        {modProgress?.exercisePassed ? (
                          <CheckCircle2
                            aria-hidden="true"
                            className="text-success size-4 shrink-0"
                          />
                        ) : (
                          <FileQuestion
                            aria-hidden="true"
                            className="text-foreground-subtle size-4 shrink-0"
                          />
                        )}
                        <span className="text-foreground min-w-0 flex-1 truncate">
                          {t("exercise")}
                        </span>
                        {modProgress?.exercisePassed ? (
                          <span className="sr-only">{t("passed")}</span>
                        ) : (
                          <Badge tone="warning" appearance="soft" size="sm">
                            {t("required")}
                          </Badge>
                        )}
                      </Link>
                    </li>
                  )}
                </ul>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
};

/* ------------------------------ lesson footer ------------------------------- */

/**
 * Marking a lesson done, and what to do next.
 *
 * Completion is explicit and stays explicit. Reaching the end of a video is not
 * the same act as saying you are done with the lesson, and this feeds a
 * credential, so nothing here marks progress on the learner's behalf.
 */
const LessonFooter = ({
  courseId,
  completed,
  courseDone,
  isQuiz,
  pending,
  onComplete,
  next,
  moduleId,
  moduleLessonsDone,
  exercisePassed,
  hasExercise,
}: {
  courseId: string;
  completed: boolean;
  courseDone: boolean;
  isQuiz: boolean;
  pending: boolean;
  onComplete: () => void;
  next: { lesson: Lesson } | undefined;
  moduleId: string;
  moduleLessonsDone: boolean;
  exercisePassed: boolean;
  hasExercise: boolean;
}) => {
  const t = useTranslations("lesson.footer");
  // The exercise is offered once the module's lessons are done: that is when it
  // becomes takeable. Offering it earlier would spend an attempt that couldn't count.
  const offerExercise = !courseDone && hasExercise && moduleLessonsDone && !exercisePassed;

  return (
    <div className="border-border bg-card flex flex-wrap items-center justify-between gap-3 rounded-lg border p-4">
      <div className="min-w-0">
        {courseDone ? (
          <p className="text-foreground flex items-center gap-2 text-sm font-medium">
            <BadgeCheck className="text-success size-4 shrink-0" />
            {t("reviewing")}
          </p>
        ) : completed ? (
          <p className="text-foreground flex items-center gap-2 text-sm font-medium">
            <CheckCircle2 className="text-success size-4 shrink-0" />
            {isQuiz ? t("quizPassed") : t("complete")}
          </p>
        ) : (
          <>
            <p className="text-foreground text-sm font-medium">{t("finished")}</p>
            <p className="text-foreground-muted mt-1 text-sm">{t("finishedHint")}</p>
          </>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {!completed && !courseDone && (
          <Button onClick={onComplete} disabled={pending}>
            {pending ? (
              t("saving")
            ) : (
              <>
                <Check className="size-3.5" />
                {t("markComplete")}
              </>
            )}
          </Button>
        )}
        {offerExercise && (
          <Button asChild variant={completed ? "default" : "outline"}>
            <Link href={`/dashboard/courses/${courseId}/modules/${moduleId}/exercise`}>
              <FileQuestion className="size-3.5" />
              {t("takeExercise")}
            </Link>
          </Button>
        )}
        {next && (
          <Button
            asChild
            variant={(completed || courseDone) && !offerExercise ? "default" : "outline"}
          >
            <Link href={`/dashboard/courses/${courseId}/lessons/${next.lesson.id}`}>
              {t("next")}
              <ArrowRight className="size-3.5 rtl:rotate-180" />
            </Link>
          </Button>
        )}
      </div>
    </div>
  );
};

/* -------------------------------- lesson body ------------------------------- */

const LessonBody = ({
  lesson,
  courseId,
  courseVersionId,
  quizClosed,
  courseDone,
}: {
  lesson: Lesson;
  courseId: string;
  courseVersionId: string;
  /** The quiz is passed or the course is finished: no further attempts. */
  quizClosed: boolean;
  courseDone: boolean;
}) => {
  const t = useTranslations("lesson.body");
  // Set when an attempt is submitted on this visit, so the runner stays up to
  // show its result even though the pass has just closed the quiz.
  const [submitted, setSubmitted] = useState(false);

  if (lesson.kind === "quiz" && quizClosed && !submitted) {
    return (
      <div className="space-y-6">
        <EmptyState
          icon={courseDone ? Lock : CheckCircle2}
          title={courseDone ? t("quizzesClosed") : t("quizPassed")}
          hint={courseDone ? t("quizzesClosedHint") : t("quizPassedHint")}
        />
        {/* The score and every answer stay readable after the quiz closes. */}
        <LastAttemptReview
          quizId={lesson.quizId ?? lesson.body.trim()}
          context="lesson"
          courseId={courseId}
          lessonId={lesson.id}
        />
      </div>
    );
  }

  if (lesson.kind === "quiz") {
    return (
      <QuizRunner
        onCompleted={() => setSubmitted(true)}
        // Older quiz lessons kept the quiz id in the body.
        quizId={lesson.quizId ?? lesson.body.trim()}
        context="lesson"
        courseId={courseId}
        courseVersionId={courseVersionId}
        lessonId={lesson.id}
      />
    );
  }

  if (
    (lesson.kind === "video" || lesson.kind === "audio") &&
    lesson.mediaPlatform &&
    lesson.mediaPlatform !== "upload"
  ) {
    return <LinkedMedia lesson={lesson} />;
  }

  if (lesson.kind === "slides" || lesson.kind === "external" || lesson.kind === "notebook") {
    return <ResourceLesson lesson={lesson} />;
  }

  if (lesson.kind === "video" || lesson.kind === "audio") {
    const Icon = lesson.kind === "video" ? Clapperboard : Volume2;

    // A playback id appears once the transcode finishes, so null means either
    // "never uploaded" or "still processing", and a learner can't tell which.
    // The copy says what's true of both, and no empty player is rendered.
    if (!lesson.muxPlaybackId) {
      return (
        <EmptyState
          icon={Icon}
          title={t("mediaMissing", { kind: lesson.kind })}
          hint={t("mediaMissingHint")}
          action={
            lesson.body ? (
              <Markdown className="text-foreground-muted mx-auto max-w-prose text-start text-sm leading-relaxed">
                {lesson.body}
              </Markdown>
            ) : undefined
          }
        />
      );
    }

    return (
      <div className="space-y-4">
        <div className="border-border overflow-hidden rounded-lg border bg-black">
          <SignedPlayer
            source={`/learning/catalog/lessons/${lesson.id}/playback`}
            // Audio-only chrome, with no black letterbox, for an audio lesson.
            audio={lesson.kind === "audio"}
            // Mux Data keys analytics off these; the lesson id lines watch data
            // up with course structure.
            metadata={{ video_id: lesson.id, video_title: lesson.title }}
            // Themed to the primary token. Playback never marks a lesson done;
            // the explicit button below is the only way.
            accentColor="var(--primary)"
            className="aspect-video w-full"
          />
        </div>
        {lesson.body && (
          <Markdown className="text-foreground-muted max-w-prose text-sm leading-relaxed">
            {lesson.body}
          </Markdown>
        )}
        <Extras lesson={lesson} />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <article className="border-border bg-card rounded-lg border p-6 sm:p-8">
        {lesson.body ? (
          // Creator bodies are untrusted input; Markdown has no raw-HTML pass.
          <Markdown>{lesson.body}</Markdown>
        ) : (
          <p className="text-foreground-muted text-sm">{t("empty")}</p>
        )}
      </article>
      <Extras lesson={lesson} />
    </div>
  );
};

/**
 * Takes the browser's download button and "save as" off a linked file. The
 * file's own address is still public, so this only removes the easy way.
 */
const NO_SAVING = {
  controlsList: "nodownload",
  onContextMenu: (event: React.MouseEvent) => event.preventDefault(),
};

/** A video or audio lesson hosted elsewhere, in that platform's player. */
const LinkedMedia = ({ lesson }: { lesson: Lesson }) => {
  const t = useTranslations("lesson.body");
  const url = (lesson.kind === "audio" ? lesson.audioUrl : lesson.videoUrl) ?? "";
  const platform = lesson.mediaPlatform ?? "direct";
  const embed = embedUrl(platform, url);
  const isVideo = lesson.kind === "video";

  return (
    <div className="space-y-4">
      {!url ? (
        <EmptyState
          icon={isVideo ? Clapperboard : Volume2}
          title={t("mediaMissing", { kind: lesson.kind })}
          hint={t("linkMissingHint")}
        />
      ) : embed ? (
        <div
          className={cn(
            "border-border overflow-hidden rounded-lg border bg-black",
            isVideo ? "aspect-video" : platform === "spotify" ? "h-58" : "h-44",
          )}
        >
          <EmbedConsent
            className="size-full rounded-none"
            policyHref="/cookie-policy"
            provider={embedProviderName(platform)}
          >
            <iframe
              src={embed}
              title={lesson.title}
              className="size-full"
              allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
              allowFullScreen
              loading="lazy"
            />
          </EmbedConsent>
        </div>
      ) : isVideo ? (
        <video
          src={url}
          controls
          {...NO_SAVING}
          preload="metadata"
          className="border-border aspect-video w-full rounded-lg border bg-black"
        />
      ) : (
        <audio src={url} controls {...NO_SAVING} preload="metadata" className="w-full" />
      )}
      {lesson.body && (
        <Markdown className="text-foreground-muted max-w-prose text-sm leading-relaxed">
          {lesson.body}
        </Markdown>
      )}
      <Extras lesson={lesson} />
    </div>
  );
};

/** Slides inline; an external page or a notebook opened from here. */
const ResourceLesson = ({ lesson }: { lesson: Lesson }) => {
  const t = useTranslations("lesson.body");
  const deck =
    lesson.kind === "slides" && lesson.slidesUrl ? slidesEmbedUrl(lesson.slidesUrl) : null;

  return (
    <div className="space-y-4">
      {lesson.kind === "slides" &&
        (deck ? (
          <div className="border-border aspect-video overflow-hidden rounded-lg border bg-black">
            <EmbedConsent
              className="size-full rounded-none"
              policyHref="/cookie-policy"
              provider={embedProviderName(deck)}
            >
              <iframe
                src={deck}
                title={lesson.title}
                className="size-full"
                allowFullScreen
                loading="lazy"
              />
            </EmbedConsent>
          </div>
        ) : (
          <EmptyState
            icon={Presentation}
            title={t("slidesMissing")}
            hint={t("slidesMissingHint")}
          />
        ))}
      {lesson.kind === "external" &&
        (lesson.externalUrl ? (
          <section className="border-border bg-card flex flex-wrap items-center gap-4 rounded-lg border p-5">
            <AppWindow className="text-foreground-muted size-6 shrink-0" />
            <div className="min-w-0 flex-1">
              <p className="text-foreground text-sm font-medium">{t("external")}</p>
              <p className="text-foreground-muted truncate text-xs">
                {new URL(lesson.externalUrl).hostname}
              </p>
            </div>
            <Button asChild>
              <a href={lesson.externalUrl} target="_blank" rel="noreferrer nofollow">
                {t("open")}
                <Link2 className="size-4" />
              </a>
            </Button>
          </section>
        ) : (
          <EmptyState icon={AppWindow} title={t("linkMissing")} />
        ))}
      {lesson.kind === "notebook" && (
        <section className="border-border bg-card flex flex-wrap items-center gap-4 rounded-lg border p-5">
          <NotebookPen className="text-foreground-muted size-6 shrink-0" />
          <div className="min-w-0 flex-1">
            <p className="text-foreground text-sm font-medium">{t("notebook")}</p>
            <p className="text-foreground-muted text-xs">{t("notebookHint")}</p>
          </div>
          <Button asChild>
            <Link
              href={
                lesson.notebookTemplateId
                  ? `/dashboard/notebooks?template=${lesson.notebookTemplateId}`
                  : "/dashboard/notebooks"
              }
            >
              {t("openNotebooks")}
            </Link>
          </Button>
        </section>
      )}
      {lesson.body && (
        <article className="border-border bg-card rounded-lg border p-6 sm:p-8">
          <Markdown>{lesson.body}</Markdown>
        </article>
      )}
      <Extras lesson={lesson} />
    </div>
  );
};

/** Transcript and attachments, wherever the lesson has them. */
const Extras = ({ lesson }: { lesson: Lesson }) => {
  const t = useTranslations("lesson.body");
  const links = (lesson.attachments ?? []).filter((a) => a.url);
  const files = (lesson.attachments ?? []).filter((a) => !a.url);
  if (!lesson.transcript && links.length === 0 && files.length === 0) return null;

  return (
    <div className="space-y-4">
      {(links.length > 0 || files.length > 0) && (
        <section className="border-border bg-card space-y-2 rounded-lg border p-4">
          <h2 className="text-foreground flex items-center gap-2 text-sm font-semibold">
            <Paperclip className="size-4" />
            {t("resources")}
          </h2>
          <ul className="space-y-1.5 text-sm">
            {links.map((a) => (
              <li key={a.id}>
                <a
                  href={a.url!}
                  target="_blank"
                  rel="noreferrer nofollow"
                  className="text-primary inline-flex items-center gap-1.5 underline-offset-2 hover:underline"
                >
                  <Link2 className="size-3.5" />
                  {a.name}
                </a>
              </li>
            ))}
            {files.map((a) => (
              <li key={a.id} className="text-foreground-muted inline-flex items-center gap-1.5">
                <FileText className="size-3.5" />
                {a.name}
              </li>
            ))}
          </ul>
        </section>
      )}
      {lesson.transcript && (
        <details className="border-border bg-card rounded-lg border p-4">
          <summary className="text-foreground cursor-pointer text-sm font-semibold">
            {t("transcript")}
          </summary>
          <p className="text-foreground-muted mt-3 text-sm leading-relaxed whitespace-pre-line">
            {lesson.transcript}
          </p>
        </details>
      )}
    </div>
  );
};
