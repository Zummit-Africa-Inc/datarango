"use client";

import MuxPlayer from "@mux/mux-player-react";
import {
  AppWindow,
  Check,
  ChevronDown,
  Clapperboard,
  ExternalLink,
  FileText,
  HelpCircle,
  Link2,
  NotebookPen,
  Paperclip,
  Presentation,
  Volume2,
  type LucideIcon,
} from "lucide-react";
import { useState } from "react";

import {
  Badge,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  Markdown,
  cn,
  embedUrl,
  slidesEmbedUrl,
  EmbedConsent,
  embedProviderName,
} from "@datarango/ui";

import { useStaffQuiz, type QuestionKind, type StaffQuiz } from "@/hooks/courses";
import type { LessonKind, ReviewLesson, ReviewModule } from "@/hooks/review";

/* ---------------------------------- pieces ---------------------------------- */

export const Eyebrow = ({ children }: { children: React.ReactNode }) => (
  <p className="text-muted-foreground text-xs font-medium tracking-[0.06em] uppercase">
    {children}
  </p>
);

export const Field = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <div className="space-y-1.5">
    <Eyebrow>{label}</Eyebrow>
    {children}
  </div>
);

export const Setting = ({ label, value }: { label: string; value: string }) => (
  <div>
    <dt className="text-muted-foreground text-xs">{label}</dt>
    <dd className="text-foreground">{value}</dd>
  </div>
);

export const Missing = ({ children }: { children: React.ReactNode }) => (
  <p className="text-warning text-sm italic">{children}</p>
);

export const Bullets = ({ items, empty }: { items?: string[]; empty: string }) =>
  items && items.length > 0 ? (
    <ul className="text-foreground list-disc space-y-1 pl-5 text-sm">
      {items.map((item, i) => (
        <li key={i}>{item}</li>
      ))}
    </ul>
  ) : (
    <Missing>{empty}</Missing>
  );

export const ExternalAnchor = ({ href, children }: { href: string; children: React.ReactNode }) => (
  <a
    href={href}
    target="_blank"
    rel="noopener noreferrer nofollow"
    className="text-primary inline-flex items-center gap-1 break-all hover:underline"
  >
    {children}
    <ExternalLink className="size-3 shrink-0" />
  </a>
);

const PLATFORMS: Record<string, string> = {
  youtube: "YouTube",
  vimeo: "Vimeo",
  loom: "Loom",
  wistia: "Wistia",
  soundcloud: "SoundCloud",
  spotify: "Spotify",
  apple_podcasts: "Apple Podcasts",
  direct: "a direct link",
};

export const platformLabel = (platform?: string | null) =>
  (platform && PLATFORMS[platform]) || "a link";

/** "1h 05m", "12m", "45s", "—". */
export const formatDuration = (seconds: number) => {
  if (!seconds || seconds <= 0) return "—";
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  if (h > 0) return `${h}h ${String(m).padStart(2, "0")}m`;
  if (m > 0) return `${m}m`;
  return `${seconds}s`;
};

/**
 * A text field trimmed, treating missing as empty. Lesson and quiz rows come
 * from another service; an older or partial reply must not take the page down.
 */
const text = (value?: string | null) => (value ?? "").trim();

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/* --------------------------------- lessons ---------------------------------- */

export const LESSON_KIND: Record<LessonKind, { icon: LucideIcon; label: string }> = {
  text: { icon: FileText, label: "Article" },
  video: { icon: Clapperboard, label: "Video" },
  audio: { icon: Volume2, label: "Audio" },
  quiz: { icon: HelpCircle, label: "Quiz" },
  notebook: { icon: NotebookPen, label: "Notebook" },
  slides: { icon: Presentation, label: "Slides" },
  external: { icon: AppWindow, label: "External" },
};

export const kindOf = (kind: string) =>
  LESSON_KIND[kind as LessonKind] ?? { icon: FileText, label: kind || "Item" };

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

/** Video or audio as a learner gets it: the media library's player, the platform's embed, or a native player. */
const MediaPlayer = ({ lesson }: { lesson: ReviewLesson }) => {
  const isVideo = lesson.kind === "video";
  const url = (isVideo ? lesson.videoUrl : lesson.audioUrl) ?? "";
  const platform = lesson.mediaPlatform ?? "direct";

  if (lesson.muxPlaybackId) {
    return (
      <div className="border-border overflow-hidden rounded-xs border bg-black">
        <MuxPlayer
          playbackId={lesson.muxPlaybackId}
          streamType="on-demand"
          audio={!isVideo}
          metadata={{ video_id: lesson.id, video_title: lesson.title }}
          accentColor="var(--primary)"
          className={cn("w-full", isVideo && "aspect-video")}
        />
      </div>
    );
  }
  if (!url) return <Missing>No {lesson.kind} attached</Missing>;

  const embed = embedUrl(platform, url);
  if (embed) {
    return (
      <div
        className={cn(
          "border-border overflow-hidden rounded-xs border bg-black",
          isVideo ? "aspect-video" : platform === "spotify" ? "h-58" : "h-44",
        )}
      >
        <EmbedConsent className="size-full rounded-none" provider={embedProviderName(platform)}>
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
    );
  }
  return isVideo ? (
    <video
      src={url}
      controls
      preload="metadata"
      className="border-border aspect-video w-full rounded-xs border bg-black"
    />
  ) : (
    <audio src={url} controls preload="metadata" className="w-full" />
  );
};

/** The lesson's own content, played or rendered the way learners see it. */
export const LessonContent = ({ lesson }: { lesson: ReviewLesson }) => {
  switch (lesson.kind) {
    case "text":
      return text(lesson.body) ? (
        <Markdown>{lesson.body ?? ""}</Markdown>
      ) : (
        <Missing>Nothing written yet</Missing>
      );
    case "video":
    case "audio": {
      const url = lesson.kind === "video" ? lesson.videoUrl : lesson.audioUrl;
      return (
        <div className="space-y-3 text-sm">
          <MediaPlayer lesson={lesson} />
          {lesson.muxPlaybackId ? (
            <p className="text-muted-foreground">Uploaded to the media library.</p>
          ) : (
            url && (
              <p className="text-muted-foreground">
                Linked from {platformLabel(lesson.mediaPlatform)}:{" "}
                <ExternalAnchor href={url}>{url}</ExternalAnchor>
              </p>
            )
          )}
          {text(lesson.body) && <Markdown>{lesson.body ?? ""}</Markdown>}
        </div>
      );
    }
    case "quiz":
      return lesson.quizId ? (
        <p className="text-foreground text-sm">
          {lesson.quizQuestionCount ?? "Some"} questions, pass at {lesson.passScore ?? 70}%.
        </p>
      ) : (
        <Missing>No quiz chosen</Missing>
      );
    case "slides": {
      if (!lesson.slidesUrl) return <Missing>No slides linked</Missing>;
      const deck = slidesEmbedUrl(lesson.slidesUrl);
      return (
        <div className="space-y-3 text-sm">
          {deck && (
            <div className="border-border aspect-video overflow-hidden rounded-xs border bg-black">
              <EmbedConsent className="size-full rounded-none" provider={embedProviderName(deck)}>
                <iframe
                  src={deck}
                  title={lesson.title}
                  className="size-full"
                  allowFullScreen
                  loading="lazy"
                />
              </EmbedConsent>
            </div>
          )}
          <p className="text-muted-foreground">
            {lesson.slideCount ? `${lesson.slideCount} slides: ` : ""}
            <ExternalAnchor href={lesson.slidesUrl}>{lesson.slidesUrl}</ExternalAnchor>
          </p>
          {text(lesson.body) && <Markdown>{lesson.body ?? ""}</Markdown>}
        </div>
      );
    }
    case "external":
      return lesson.externalUrl ? (
        <div className="space-y-2 text-sm">
          <ExternalAnchor href={lesson.externalUrl}>{lesson.externalUrl}</ExternalAnchor>
          {text(lesson.body) && <Markdown>{lesson.body ?? ""}</Markdown>}
        </div>
      ) : (
        <Missing>No link</Missing>
      );
    case "notebook":
      return lesson.notebookTemplateId ? (
        <div className="space-y-2 text-sm">
          <p className="text-foreground">
            A notebook template is attached{" "}
            <span className="text-muted-foreground font-mono text-xs">
              ({lesson.notebookTemplateId})
            </span>
            .
          </p>
          {text(lesson.body) && <Markdown>{lesson.body ?? ""}</Markdown>}
        </div>
      ) : (
        <Missing>No notebook</Missing>
      );
    default:
      return text(lesson.body) ? <Markdown>{lesson.body ?? ""}</Markdown> : null;
  }
};

/** Attachments and transcript, when the lesson has them. */
export const LessonExtras = ({ lesson }: { lesson: ReviewLesson }) => (
  <>
    {lesson.attachments && lesson.attachments.length > 0 && (
      <Field label="Attachments">
        <ul className="space-y-1 text-sm">
          {lesson.attachments.map((a) => (
            <li key={a.id} className="flex items-center gap-2">
              {a.url ? (
                <Link2 className="text-muted-foreground size-4" />
              ) : (
                <Paperclip className="text-muted-foreground size-4" />
              )}
              {a.url ? <ExternalAnchor href={a.url}>{a.name}</ExternalAnchor> : a.name}
            </li>
          ))}
        </ul>
      </Field>
    )}
    {lesson.transcript && (
      <details className="text-sm">
        <summary className="text-foreground cursor-pointer font-medium">Transcript</summary>
        <p className="text-muted-foreground mt-2 whitespace-pre-line">{lesson.transcript}</p>
      </details>
    )}
  </>
);

/* ---------------------------------- quizzes --------------------------------- */

const QUESTION_KIND: Record<QuestionKind, string> = {
  mcq: "Single choice",
  multiSelect: "Multiple choice",
  shortAnswer: "Short answer",
  codeSnippet: "Code",
  notebook: "Notebook",
};

const QUIZ_STATUS: Record<StaffQuiz["status"], string> = {
  draft: "Draft",
  published: "Published",
  archived: "Archived",
};

/**
 * The quiz in full: its settings and every question with the answer key.
 * `passScore` and `maxAttempts` are what the course sets for this use of the
 * quiz, which can differ from the quiz's own defaults.
 */
const QuizDetail = ({
  quizId,
  passScore,
  maxAttempts,
}: {
  quizId: string;
  passScore?: number | null;
  maxAttempts?: number | null;
}) => {
  const { data: quiz, isLoading, error } = useStaffQuiz(quizId);

  if (isLoading) return <p className="text-muted-foreground text-sm">Loading the quiz…</p>;
  if (!quiz) return <Missing>{error?.message ?? "The quiz couldn't be loaded."}</Missing>;

  const attempts = maxAttempts ?? quiz.maxAttempts;

  return (
    <div className="space-y-4">
      <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-3">
        <Setting label="Quiz" value={quiz.title} />
        <Setting label="Status" value={QUIZ_STATUS[quiz.status] ?? quiz.status} />
        <Setting
          label="Questions"
          value={`${quiz.questions.length} · ${plural(quiz.pointsAvailable, "point")}`}
        />
        <Setting
          label="Pass mark"
          value={
            passScore != null && passScore !== quiz.passThresholdPercent
              ? `${passScore}% here (quiz default ${quiz.passThresholdPercent}%)`
              : `${passScore ?? quiz.passThresholdPercent}%`
          }
        />
        <Setting label="Attempts" value={attempts ? String(attempts) : "Unlimited"} />
        <Setting
          label="Time limit"
          value={quiz.timeLimitSeconds ? formatDuration(quiz.timeLimitSeconds) : "None"}
        />
      </dl>
      {text(quiz.description) && <Markdown>{quiz.description}</Markdown>}

      <ol className="space-y-3">
        {quiz.questions.map((q, i) => (
          <li key={q.id} className="border-border rounded-xs border p-3">
            <div className="mb-2 flex flex-wrap items-center gap-2 text-xs">
              <span className="text-foreground font-medium">Question {i + 1}</span>
              <Badge appearance="outline" tone="neutral">
                {QUESTION_KIND[q.kind] ?? q.kind}
              </Badge>
              <span className="text-muted-foreground">{plural(q.points, "point")}</span>
              {q.requiresManualGrading && (
                <Badge appearance="soft" tone="warning">
                  Marked by hand
                </Badge>
              )}
            </div>
            <p className="text-foreground text-sm whitespace-pre-line">{q.prompt}</p>
            {q.starterCode && (
              <pre className="bg-muted mt-2 overflow-x-auto rounded-xs p-2 font-mono text-xs">
                {q.starterCode}
              </pre>
            )}
            {q.options.length > 0 ? (
              <ul className="mt-2 space-y-1 text-sm">
                {q.options.map((o) => {
                  const right = q.correct.includes(o.id);
                  return (
                    <li
                      key={o.id}
                      className={cn(
                        "flex items-start gap-2 rounded-xs px-2 py-1",
                        right ? "bg-success/10 text-foreground" : "text-muted-foreground",
                      )}
                    >
                      <Check
                        aria-label={right ? "Correct" : undefined}
                        className={cn(
                          "mt-0.5 size-4 shrink-0",
                          right ? "text-success" : "invisible",
                        )}
                      />
                      {o.text}
                    </li>
                  );
                })}
              </ul>
            ) : q.correct.length > 0 ? (
              <p className="text-muted-foreground mt-2 text-sm">
                Accepted: <span className="text-foreground">{q.correct.join(" · ")}</span>
              </p>
            ) : (
              !q.requiresManualGrading && <Missing>No answer key</Missing>
            )}
          </li>
        ))}
      </ol>
    </div>
  );
};

/* ---------------------------------- modals ---------------------------------- */

const MODAL = "max-h-[85vh] overflow-y-auto sm:max-w-3xl";

export const LessonDialog = ({
  lesson,
  moduleTitle,
  onClose,
}: {
  lesson: ReviewLesson | null;
  moduleTitle: string;
  onClose: () => void;
}) => (
  <Dialog open={!!lesson} onOpenChange={(open) => !open && onClose()}>
    <DialogContent className={MODAL} showCloseButton>
      {lesson && <LessonModalBody lesson={lesson} moduleTitle={moduleTitle} />}
    </DialogContent>
  </Dialog>
);

const LessonModalBody = ({
  lesson,
  moduleTitle,
}: {
  lesson: ReviewLesson;
  moduleTitle: string;
}) => {
  const { icon: Icon, label } = kindOf(lesson.kind);
  const missing = missingContent(lesson);

  return (
    <div className="space-y-5">
      <DialogHeader>
        <Eyebrow>
          <Icon className="mr-1 inline size-3.5 align-[-2px]" />
          {label}
        </Eyebrow>
        <DialogTitle className="font-display text-foreground pr-8 text-xl">
          {lesson.title}
        </DialogTitle>
        <DialogDescription>{moduleTitle}</DialogDescription>
      </DialogHeader>

      <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-3">
        <Setting label="Length" value={formatDuration(lesson.durationSeconds ?? 0)} />
        <Setting label="Required" value={lesson.isRequired === false ? "Optional" : "Required"} />
        <Setting label="Free preview" value={lesson.isPreview ? "Yes" : "No"} />
        {lesson.mediaDurationSeconds ? (
          <Setting label="Media length" value={formatDuration(lesson.mediaDurationSeconds)} />
        ) : null}
        {lesson.kind === "quiz" && (
          <Setting label="To complete" value={`Pass the quiz at ${lesson.passScore ?? 70}%`} />
        )}
      </dl>
      {missing && (
        <Badge tone="warning" appearance="soft">
          {missing}
        </Badge>
      )}

      {lesson.kind === "quiz" && lesson.quizId ? (
        <QuizDetail quizId={lesson.quizId} passScore={lesson.passScore} />
      ) : (
        <LessonContent lesson={lesson} />
      )}
      <LessonExtras lesson={lesson} />
    </div>
  );
};

const ExerciseDialog = ({
  module,
  onClose,
}: {
  module: ReviewModule | null;
  onClose: () => void;
}) => (
  <Dialog open={!!module} onOpenChange={(open) => !open && onClose()}>
    <DialogContent className={MODAL} showCloseButton>
      {module?.exerciseId && (
        <div className="space-y-5">
          <DialogHeader>
            <Eyebrow>Module exercise</Eyebrow>
            <DialogTitle className="font-display text-foreground pr-8 text-xl">
              {module.title}
            </DialogTitle>
            <DialogDescription>
              Learners pass this to finish the module
              {module.requireAllRequiredItems === false ? "" : ", after every required lesson"}.
            </DialogDescription>
          </DialogHeader>
          <QuizDetail
            quizId={module.exerciseId}
            passScore={module.exercisePassScore ?? 70}
            maxAttempts={module.exerciseMaxAttempts}
          />
        </div>
      )}
    </DialogContent>
  </Dialog>
);

/**
 * The course's optional end-of-course test, as a row that opens the quiz in
 * the same modal a module exercise uses. Renders nothing when there is none.
 */
export const FinalTestRow = ({ quizId }: { quizId?: string | null }) => {
  const [open, setOpen] = useState(false);
  if (!quizId) return null;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="border-border hover:bg-muted/40 flex w-full items-center gap-3 rounded-xs border px-4 py-3 text-left text-sm"
      >
        <span className="min-w-0 flex-1">
          <span className="text-foreground block font-medium">End-of-course test</span>
          <span className="text-muted-foreground block text-xs">
            Learners pass this, after every module, to complete the course.
          </span>
        </span>
        <span className="text-primary text-xs">View</span>
      </button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className={MODAL} showCloseButton>
          <div className="space-y-5">
            <DialogHeader>
              <DialogTitle className="font-display text-foreground pr-8 text-xl">
                End-of-course test
              </DialogTitle>
              <DialogDescription>
                Learners pass this, after every module, to complete the course.
              </DialogDescription>
            </DialogHeader>
            {open && <QuizDetail quizId={quizId} />}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
};

/* --------------------------------- outline ---------------------------------- */

/**
 * Modules as an accordion with one open at a time; each lesson and exercise
 * opens in a modal, so a long course stays a short page.
 */
export const CourseOutline = ({
  modules,
  finalTestId,
}: {
  modules: ReviewModule[];
  finalTestId?: string | null;
}) => {
  const [open, setOpen] = useState<string | null>(modules[0]?.id ?? null);
  const [lesson, setLesson] = useState<{ lesson: ReviewLesson; module: string } | null>(null);
  const [exercise, setExercise] = useState<ReviewModule | null>(null);

  if (modules.length === 0) {
    return (
      <div className="space-y-3">
        <p className="text-muted-foreground text-sm">No modules yet.</p>
        <FinalTestRow quizId={finalTestId} />
      </div>
    );
  }

  return (
    <>
      <div className="border-border divide-border divide-y rounded-xs border">
        {modules.map((module, i) => (
          <ModuleItem
            key={module.id}
            index={i}
            module={module}
            modules={modules}
            open={open === module.id}
            onToggle={() => setOpen(open === module.id ? null : module.id)}
            onLesson={(l) => setLesson({ lesson: l, module: module.title })}
            onExercise={() => setExercise(module)}
          />
        ))}
      </div>
      <LessonDialog
        lesson={lesson?.lesson ?? null}
        moduleTitle={lesson?.module ?? ""}
        onClose={() => setLesson(null)}
      />
      <ExerciseDialog module={exercise} onClose={() => setExercise(null)} />
      {finalTestId && (
        <div className="mt-3">
          <FinalTestRow quizId={finalTestId} />
        </div>
      )}
    </>
  );
};

const ModuleItem = ({
  index,
  module,
  modules,
  open,
  onToggle,
  onLesson,
  onExercise,
}: {
  index: number;
  module: ReviewModule;
  modules: ReviewModule[];
  open: boolean;
  onToggle: () => void;
  onLesson: (lesson: ReviewLesson) => void;
  onExercise: () => void;
}) => {
  const problems = module.lessons.filter((l) => missingContent(l)).length;
  const prerequisites = (module.prerequisiteModuleIds ?? [])
    .map((id) => modules.find((m) => m.id === id)?.title)
    .filter(Boolean);
  const panelId = `module-${module.id}`;

  return (
    <section>
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        aria-controls={panelId}
        className="hover:bg-muted/40 flex w-full items-center gap-3 px-4 py-3 text-left"
      >
        <span className="text-muted-foreground w-6 text-xs tabular-nums">
          {String(index + 1).padStart(2, "0")}
        </span>
        <span className="min-w-0 flex-1">
          <span className="text-foreground block truncate font-medium">{module.title}</span>
          <span className="text-muted-foreground block truncate text-xs">
            {plural(module.lessons.length, "lesson")} ·{" "}
            {formatDuration(module.durationSeconds ?? 0)}
            {module.summary ? ` · ${module.summary}` : ""}
          </span>
        </span>
        {module.isPreview && (
          <Badge tone="neutral" appearance="outline">
            Free preview
          </Badge>
        )}
        {problems > 0 && (
          <Badge tone="warning" appearance="soft">
            {problems} to check
          </Badge>
        )}
        {!module.exerciseId && (
          <Badge tone="neutral" appearance="soft">
            No exercise
          </Badge>
        )}
        <ChevronDown
          className={cn("text-muted-foreground size-4 transition-transform", open && "rotate-180")}
        />
      </button>

      {open && (
        <div id={panelId} className="border-border space-y-5 border-t px-4 py-4">
          <div className="grid gap-5 lg:grid-cols-2">
            <Field label="Description">
              {module.description ? (
                <Markdown>{module.description}</Markdown>
              ) : (
                <Missing>No description</Missing>
              )}
            </Field>
            <Field label="Objectives">
              <Bullets items={module.objectives} empty="No objectives" />
            </Field>
          </div>
          <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2 xl:grid-cols-3">
            <Setting
              label="Comes after"
              value={prerequisites.length ? prerequisites.join(", ") : "Nothing"}
            />
            <Setting
              label="Unlocks"
              value={
                module.unlockAfterDays
                  ? `${plural(module.unlockAfterDays, "day")} after enrolling`
                  : "Straight away"
              }
            />
            <Setting
              label="Complete when"
              value={
                module.requireAllRequiredItems === false
                  ? "The exercise is passed"
                  : "Every required lesson is done"
              }
            />
            <Setting
              label="Exercise"
              value={
                module.exerciseId
                  ? `Pass at ${module.exercisePassScore ?? 70}%, ${
                      module.exerciseMaxAttempts
                        ? plural(module.exerciseMaxAttempts, "attempt")
                        : "unlimited attempts"
                    }`
                  : "None"
              }
            />
            <Setting
              label="Reward"
              value={module.rewardTokens ? `${module.rewardTokens} tokens` : "None"}
            />
            <Setting label="Free preview" value={module.isPreview ? "Yes" : "No"} />
          </dl>

          <div>
            <Eyebrow>Lessons</Eyebrow>
            <ul className="border-border divide-border mt-2 divide-y rounded-xs border">
              {module.lessons.map((lesson) => {
                const { icon: Icon, label } = kindOf(lesson.kind);
                const missing = missingContent(lesson);
                return (
                  <li key={lesson.id}>
                    <button
                      type="button"
                      onClick={() => onLesson(lesson)}
                      className="hover:bg-muted/40 flex w-full items-center gap-3 px-3 py-2.5 text-left text-sm"
                    >
                      <span className="bg-muted text-muted-foreground grid size-7 shrink-0 place-items-center rounded-xs">
                        <Icon className="size-4" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="text-foreground block truncate">{lesson.title}</span>
                        <span className="text-muted-foreground block text-xs">
                          {label} · {formatDuration(lesson.durationSeconds ?? 0)}
                          {lesson.kind === "quiz" && ` · pass at ${lesson.passScore ?? 70}%`}
                          {lesson.isRequired === false && " · optional"}
                          {lesson.isPreview && " · free preview"}
                        </span>
                      </span>
                      {missing && (
                        <Badge tone="warning" appearance="soft">
                          {missing}
                        </Badge>
                      )}
                      <span className="text-primary text-xs">View</span>
                    </button>
                  </li>
                );
              })}
              {module.exerciseId && (
                <li>
                  <button
                    type="button"
                    onClick={onExercise}
                    className="hover:bg-muted/40 flex w-full items-center gap-3 px-3 py-2.5 text-left text-sm"
                  >
                    <span className="bg-muted text-muted-foreground grid size-7 shrink-0 place-items-center rounded-xs">
                      <HelpCircle className="size-4" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="text-foreground block truncate">Module exercise</span>
                      <span className="text-muted-foreground block text-xs">
                        Quiz · pass at {module.exercisePassScore ?? 70}%
                      </span>
                    </span>
                    <span className="text-primary text-xs">View</span>
                  </button>
                </li>
              )}
              {module.lessons.length === 0 && !module.exerciseId && (
                <li className="px-3 py-2.5">
                  <Missing>No lessons</Missing>
                </li>
              )}
            </ul>
          </div>
        </div>
      )}
    </section>
  );
};
