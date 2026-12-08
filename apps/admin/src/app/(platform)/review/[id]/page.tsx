"use client";

import {
  AppWindow,
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronDown,
  CircleAlert,
  Clapperboard,
  ExternalLink,
  FileText,
  HelpCircle,
  Link2,
  NotebookPen,
  Paperclip,
  Presentation,
  Volume2,
  X,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { Suspense, useEffect, useState } from "react";

import { useStaffPermission } from "@datarango/auth";
import {
  Badge,
  Button,
  CatalogueCover,
  CatalogueThumbnail,
  Markdown,
  PageLayout,
  Price,
  Skeleton,
  Textarea,
  cn,
  formatMoney,
  listParam,
  parsePrices,
  pricingFromPrices,
  useListParams,
} from "@datarango/ui";

import { Notice } from "@/components/people-ui";
import {
  useApproveCourse,
  useRejectCourse,
  useReviewCoursePrice,
  useReviewCourseTree,
  type LessonKind,
  type ReviewCourseTree,
  type ReviewLesson,
  type ReviewModule,
} from "@/hooks/review";

/**
 * Reviewing a submitted course, section by section in the order the creator
 * built it in the studio: overview, curriculum, pricing and access, media.
 * Each section is marked reviewed (with optional notes for the creator)
 * before the decision. Approving needs every section reviewed; sending back
 * needs a reason, which the server refuses to go without as well.
 */
export default function ReviewCoursePage() {
  return (
    <Suspense fallback={<Skeleton skeleton="page" />}>
      <CourseReview />
    </Suspense>
  );
}

const SECTIONS = [
  { id: "overview", label: "Overview" },
  { id: "curriculum", label: "Curriculum" },
  { id: "pricing", label: "Pricing & access" },
  { id: "media", label: "Media" },
] as const;
const STEPS = [...SECTIONS, { id: "decision", label: "Decision" }] as const;

type SectionId = (typeof SECTIONS)[number]["id"];
type StepId = (typeof STEPS)[number]["id"];
type Progress = Record<SectionId, { reviewed: boolean; notes: string }>;

const EMPTY: Progress = {
  overview: { reviewed: false, notes: "" },
  curriculum: { reviewed: false, notes: "" },
  pricing: { reviewed: false, notes: "" },
  media: { reviewed: false, notes: "" },
};

/**
 * Review progress for this course, kept in the browser session so a reload
 * or a detour to another tab doesn't lose it. Nothing here is sent until the
 * decision.
 */
const useProgress = (courseId: string) => {
  const key = `datarango:review:${courseId}`;
  const [progress, setProgress] = useState<Progress>(EMPTY);

  useEffect(() => {
    try {
      const saved = sessionStorage.getItem(key);
      if (saved) setProgress({ ...EMPTY, ...(JSON.parse(saved) as Partial<Progress>) });
    } catch {
      // A corrupt or blocked store just means starting fresh.
    }
  }, [key]);

  const update = (section: SectionId, patch: Partial<Progress[SectionId]>) =>
    setProgress((current) => {
      const next = { ...current, [section]: { ...current[section], ...patch } };
      try {
        sessionStorage.setItem(key, JSON.stringify(next));
      } catch {
        // Not persisting is fine; the page still works.
      }
      return next;
    });

  const clear = () => {
    try {
      sessionStorage.removeItem(key);
    } catch {
      // Nothing to clear.
    }
  };

  return { progress, update, clear };
};

const CourseReview = () => {
  const { id: courseId } = useParams<{ id: string }>();
  const canReview = useStaffPermission("creator:courses:approve");
  const { data: tree, isLoading } = useReviewCourseTree(canReview ? courseId : null);
  const { progress, update, clear } = useProgress(courseId);
  const { params, set } = useListParams({
    step: listParam.oneOf(
      STEPS.map((s) => s.id),
      "overview",
    ),
  });

  if (!canReview) {
    return (
      <PageLayout title="Review course">
        <Notice
          title="You can't review courses"
          body="Deciding what the platform publishes needs the creator:courses:approve permission."
        />
      </PageLayout>
    );
  }
  if (isLoading) return <Skeleton skeleton="page" />;
  if (!tree) {
    return (
      <PageLayout title="Review course">
        <BackToQueue />
        <Notice
          icon={<CircleAlert className="text-muted-foreground mx-auto size-8" strokeWidth={1.5} />}
          title="This course isn't waiting for review"
          body="The creator may have withdrawn it, or another reviewer has already decided."
        />
      </PageLayout>
    );
  }

  const stepIndex = STEPS.findIndex((s) => s.id === params.step);
  const step = STEPS[stepIndex]!;
  const next = STEPS[stepIndex + 1];
  const prev = STEPS[stepIndex - 1];
  const go = (id: StepId) => {
    set({ step: id });
    window.scrollTo({ top: 0 });
  };
  const reviewedCount = SECTIONS.filter((s) => progress[s.id].reviewed).length;

  return (
    <div className="space-y-6">
      <header className="space-y-4">
        <BackToQueue />
        <div className="flex flex-wrap items-center gap-3">
          <div className="min-w-0 flex-1">
            <h1 className="font-heading text-ink truncate text-2xl">{tree.course.title}</h1>
            <p className="text-muted-foreground text-xs">
              Step {stepIndex + 1} of {STEPS.length} · {step.label} · {reviewedCount} of{" "}
              {SECTIONS.length} sections reviewed
            </p>
          </div>
          <Badge tone="warning" appearance="soft">
            In review
          </Badge>
          {prev && (
            <Button variant="outline" onClick={() => go(prev.id)}>
              <ArrowLeft className="size-4" />
              Back
            </Button>
          )}
          {next && (
            <Button onClick={() => go(next.id)}>
              {next.label}
              <ArrowRight className="size-4" />
            </Button>
          )}
        </div>
        <nav
          aria-label="Review steps"
          className="border-hairline flex gap-1 overflow-x-auto border-b"
        >
          {STEPS.map((s, i) => {
            const done = s.id !== "decision" && progress[s.id].reviewed;
            const current = s.id === step.id;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => go(s.id)}
                aria-current={current ? "step" : undefined}
                className={cn(
                  "-mb-px flex shrink-0 items-center gap-2 border-b-2 px-3 py-2.5 text-sm transition-colors",
                  current
                    ? "border-primary text-ink font-medium"
                    : "text-muted-foreground hover:text-ink border-transparent",
                )}
              >
                <span
                  className={cn(
                    "grid size-5 place-items-center rounded-full text-[0.6875rem] tabular-nums",
                    done
                      ? "bg-primary text-primary-foreground"
                      : current
                        ? "bg-primary-soft text-primary"
                        : "bg-muted text-muted-foreground",
                  )}
                >
                  {done ? <Check className="size-3" /> : i + 1}
                </span>
                {s.label}
              </button>
            );
          })}
        </nav>
      </header>

      {step.id === "overview" && <OverviewSection tree={tree} />}
      {step.id === "curriculum" && <CurriculumSection tree={tree} />}
      {step.id === "pricing" && <PricingSection tree={tree} />}
      {step.id === "media" && <MediaSection tree={tree} />}

      {step.id !== "decision" ? (
        <SectionReview
          label={step.label}
          state={progress[step.id]}
          onChange={(patch) => update(step.id as SectionId, patch)}
          onNext={next ? () => go(next.id) : undefined}
          nextLabel={next?.label}
        />
      ) : (
        <Decision tree={tree} progress={progress} onGo={go} onDecided={clear} />
      )}
    </div>
  );
};

const BackToQueue = () => (
  <Link
    href="/review"
    className="text-muted-foreground hover:text-ink inline-flex items-center gap-1 text-sm"
  >
    <ArrowLeft className="size-4" /> Review queue
  </Link>
);

/* ------------------------------ section review ------------------------------ */

const SectionReview = ({
  label,
  state,
  onChange,
  onNext,
  nextLabel,
}: {
  label: string;
  state: { reviewed: boolean; notes: string };
  onChange: (patch: Partial<{ reviewed: boolean; notes: string }>) => void;
  onNext?: () => void;
  nextLabel?: string;
}) => (
  <section className="border-hairline bg-card space-y-3 rounded-xs border p-5">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h2 className="text-ink text-sm font-medium">Your review of {label.toLowerCase()}</h2>
      {state.reviewed && (
        <Badge tone="success" appearance="soft">
          Reviewed
        </Badge>
      )}
    </div>
    <Textarea
      rows={3}
      value={state.notes}
      onChange={(e) => onChange({ notes: e.target.value })}
      placeholder="Anything the creator should change here? These notes become the reason if you send the course back."
      aria-label={`Notes on ${label}`}
    />
    <div className="flex flex-wrap justify-end gap-2">
      {state.reviewed ? (
        <Button variant="outline" onClick={() => onChange({ reviewed: false })}>
          Mark as not reviewed
        </Button>
      ) : (
        <Button
          variant={onNext ? "outline" : "default"}
          onClick={() => onChange({ reviewed: true })}
        >
          <Check className="size-4" />
          Mark as reviewed
        </Button>
      )}
      {onNext && (
        <Button
          onClick={() => {
            if (!state.reviewed) onChange({ reviewed: true });
            onNext();
          }}
        >
          {state.reviewed ? nextLabel : `Reviewed, on to ${nextLabel?.toLowerCase()}`}
          <ArrowRight className="size-4" />
        </Button>
      )}
    </div>
  </section>
);

/* --------------------------------- overview --------------------------------- */

const OverviewSection = ({ tree }: { tree: ReviewCourseTree }) => {
  const { course } = tree;
  return (
    <div className="grid gap-6 xl:grid-cols-3">
      <div className="space-y-6 xl:col-span-2">
        <Panel>
          <div className="grid gap-5 lg:grid-cols-2">
            <Field label="Title">
              <p className="font-heading text-ink text-2xl">{course.title}</p>
            </Field>
            <Field label="One-line summary">
              <Text value={course.summary} empty="No summary" />
            </Field>
          </div>
        </Panel>
        <Panel>
          <Field label="About this course">
            {course.overview ? (
              <Markdown>{course.overview}</Markdown>
            ) : (
              <Missing>No description</Missing>
            )}
          </Field>
          <Field label="What learners will achieve">
            <Bullets items={course.learningOutcomes} empty="No outcomes listed" />
          </Field>
          <Field label="Before starting">
            <Bullets items={course.prerequisites} empty="No prerequisites" />
          </Field>
          <Field label="Who it's for">
            <Text value={course.targetAudience} empty="Not said" />
          </Field>
        </Panel>
      </div>
      <aside className="space-y-2">
        <Eyebrow>Card preview</Eyebrow>
        <PreviewCard tree={tree} />
      </aside>
    </div>
  );
};

/* -------------------------------- curriculum -------------------------------- */

const LESSON_KIND: Record<LessonKind, { icon: LucideIcon; label: string }> = {
  text: { icon: FileText, label: "Article" },
  video: { icon: Clapperboard, label: "Video" },
  audio: { icon: Volume2, label: "Audio" },
  quiz: { icon: HelpCircle, label: "Quiz" },
  notebook: { icon: NotebookPen, label: "Notebook" },
  slides: { icon: Presentation, label: "Slides" },
  external: { icon: AppWindow, label: "External" },
};

const kindOf = (kind: string) =>
  LESSON_KIND[kind as LessonKind] ?? { icon: FileText, label: kind || "Item" };

/** What a learner would find missing, if anything. Linked media counts as attached. */
const missingContent = (lesson: ReviewLesson): string | null => {
  switch (lesson.kind) {
    case "text":
      return lesson.body.trim() ? null : "Empty article";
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

const CurriculumSection = ({ tree }: { tree: ReviewCourseTree }) => {
  const [open, setOpen] = useState<string | null>(tree.modules[0]?.id ?? null);
  const items = tree.modules.reduce((n, m) => n + m.lessons.length, 0);
  const total = tree.modules.reduce((n, m) => n + (m.durationSeconds ?? 0), 0);

  return (
    <div className="space-y-4">
      <SectionHeading
        title="Curriculum"
        hint={`${tree.modules.length} module${tree.modules.length === 1 ? "" : "s"} · ${items} item${items === 1 ? "" : "s"} · ${formatDuration(total)}`}
      />
      {tree.modules.length === 0 ? (
        <Missing>No modules</Missing>
      ) : (
        tree.modules.map((module, i) => (
          <ModuleReview
            key={module.id}
            index={i}
            module={module}
            modules={tree.modules}
            open={open === module.id}
            onToggle={() => setOpen(open === module.id ? null : module.id)}
          />
        ))
      )}
    </div>
  );
};

const ModuleReview = ({
  index,
  module,
  modules,
  open,
  onToggle,
}: {
  index: number;
  module: ReviewModule;
  modules: ReviewModule[];
  open: boolean;
  onToggle: () => void;
}) => {
  const problems = module.lessons.filter((l) => missingContent(l)).length;
  const prerequisites = (module.prerequisiteModuleIds ?? [])
    .map((id) => modules.find((m) => m.id === id)?.title)
    .filter(Boolean);

  return (
    <section className="border-hairline bg-card rounded-xs border">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className="flex w-full items-center gap-3 px-4 py-3 text-left"
      >
        <span className="text-muted-foreground w-6 text-xs tabular-nums">
          {String(index + 1).padStart(2, "0")}
        </span>
        <span className="min-w-0 flex-1">
          <span className="text-ink block truncate font-medium">{module.title}</span>
          <span className="text-muted-foreground block truncate text-xs">
            {module.lessons.length} item{module.lessons.length === 1 ? "" : "s"} ·{" "}
            {formatDuration(module.durationSeconds ?? 0)}
            {module.summary ? ` · ${module.summary}` : ""}
          </span>
        </span>
        {problems > 0 && (
          <Badge tone="warning" appearance="soft">
            {problems} to check
          </Badge>
        )}
        {module.exerciseId ? (
          <Badge tone="success" appearance="soft">
            Exercise set
          </Badge>
        ) : (
          <Badge tone="danger" appearance="soft">
            No exercise
          </Badge>
        )}
        <ChevronDown
          className={cn("text-muted-foreground size-4 transition-transform", open && "rotate-180")}
        />
      </button>

      {open && (
        <div className="border-hairline space-y-5 border-t px-4 py-4">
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
            <Setting label="Free preview" value={module.isPreview ? "Yes" : "No"} />
            <Setting
              label="Unlocks"
              value={
                module.unlockAfterDays
                  ? `${module.unlockAfterDays} day${module.unlockAfterDays === 1 ? "" : "s"} after enrolling`
                  : "Straight away"
              }
            />
            <Setting
              label="Complete when"
              value={
                module.requireAllRequiredItems === false
                  ? "The exercise is passed"
                  : "Every required item is done"
              }
            />
            <Setting
              label="Comes after"
              value={prerequisites.length ? prerequisites.join(", ") : "Nothing"}
            />
            <Setting
              label="Exercise"
              value={
                module.exerciseId
                  ? `Pass at ${module.exercisePassScore ?? 70}%${
                      module.exerciseMaxAttempts ? `, ${module.exerciseMaxAttempts} attempts` : ""
                    }`
                  : "None"
              }
            />
            <Setting
              label="Reward"
              value={module.rewardTokens ? `${module.rewardTokens} tokens` : "None"}
            />
          </dl>

          <div>
            <Eyebrow>Items</Eyebrow>
            {module.lessons.length === 0 ? (
              <Missing>No items</Missing>
            ) : (
              <ul className="border-hairline divide-hairline mt-2 divide-y rounded-xs border">
                {module.lessons.map((lesson) => (
                  <LessonReview key={lesson.id} lesson={lesson} />
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </section>
  );
};

const LessonReview = ({ lesson }: { lesson: ReviewLesson }) => {
  const [open, setOpen] = useState(false);
  const { icon: Icon, label } = kindOf(lesson.kind);
  const missing = missingContent(lesson);

  return (
    <li>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="hover:bg-muted/40 flex w-full items-center gap-3 px-3 py-2.5 text-left text-sm"
      >
        <span className="bg-muted text-muted-foreground grid size-7 shrink-0 place-items-center rounded-xs">
          <Icon className="size-4" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="text-ink block truncate">{lesson.title}</span>
          <span className="text-muted-foreground block text-xs">
            {label} · {formatDuration(lesson.durationSeconds ?? 0)}
            {lesson.isRequired === false && " · optional"}
            {lesson.isPreview && " · free preview"}
          </span>
        </span>
        {missing && (
          <Badge tone="warning" appearance="soft">
            {missing}
          </Badge>
        )}
        <ChevronDown
          className={cn("text-muted-foreground size-4 transition-transform", open && "rotate-180")}
        />
      </button>
      {open && (
        <div className="bg-muted/20 border-hairline space-y-4 border-t px-4 py-4">
          <LessonContent lesson={lesson} />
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
              <summary className="text-ink cursor-pointer font-medium">Transcript</summary>
              <p className="text-muted-foreground mt-2 whitespace-pre-line">{lesson.transcript}</p>
            </details>
          )}
        </div>
      )}
    </li>
  );
};

const LessonContent = ({ lesson }: { lesson: ReviewLesson }) => {
  switch (lesson.kind) {
    case "text":
      return lesson.body.trim() ? (
        <Markdown>{lesson.body}</Markdown>
      ) : (
        <Missing>Nothing written yet</Missing>
      );
    case "video":
    case "audio": {
      const url = lesson.kind === "video" ? lesson.videoUrl : lesson.audioUrl;
      return (
        <div className="space-y-2 text-sm">
          {lesson.muxPlaybackId ? (
            <p className="text-ink">Uploaded to the media library and ready to play.</p>
          ) : url ? (
            <p className="text-ink">
              Linked from {platformLabel(lesson.mediaPlatform)}:{" "}
              <ExternalAnchor href={url}>{url}</ExternalAnchor>
            </p>
          ) : (
            <Missing>No {lesson.kind} attached</Missing>
          )}
          {lesson.body.trim() && <Markdown>{lesson.body}</Markdown>}
        </div>
      );
    }
    case "quiz":
      return lesson.quizId ? (
        <p className="text-ink text-sm">
          {lesson.quizQuestionCount ?? "Some"} questions, pass at {lesson.passScore ?? 70}%.
        </p>
      ) : (
        <Missing>No quiz chosen</Missing>
      );
    case "slides":
      return lesson.slidesUrl ? (
        <p className="text-ink text-sm">
          {lesson.slideCount ? `${lesson.slideCount} slides: ` : ""}
          <ExternalAnchor href={lesson.slidesUrl}>{lesson.slidesUrl}</ExternalAnchor>
        </p>
      ) : (
        <Missing>No slides linked</Missing>
      );
    case "external":
      return lesson.externalUrl ? (
        <div className="space-y-2 text-sm">
          <ExternalAnchor href={lesson.externalUrl}>{lesson.externalUrl}</ExternalAnchor>
          {lesson.body.trim() && <Markdown>{lesson.body}</Markdown>}
        </div>
      ) : (
        <Missing>No link</Missing>
      );
    case "notebook":
      return lesson.notebookTemplateId ? (
        <p className="text-ink text-sm">A notebook template is attached.</p>
      ) : (
        <Missing>No notebook</Missing>
      );
    default:
      return lesson.body.trim() ? <Markdown>{lesson.body}</Markdown> : null;
  }
};

/* --------------------------------- pricing ---------------------------------- */

const PricingSection = ({ tree }: { tree: ReviewCourseTree }) => {
  const prices = parsePrices(tree.course.pricesJson);
  const { data } = useReviewCoursePrice(tree.course.id);
  const wallet = data?.price;

  return (
    <div className="grid gap-6 xl:grid-cols-3">
      <Panel className="xl:col-span-2">
        <SectionHeading
          title="Pricing and access"
          hint="Free, or one price that learners and organizations pay in cash or tokens."
        />
        {prices && prices.length > 0 ? (
          <dl className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
            {prices.map((p) => (
              <Setting
                key={p.currency}
                label={`Cash price (${p.currency})`}
                value={formatMoney(p.amountMinor, p.currency)}
              />
            ))}
            <Setting
              label="Token price"
              value={
                wallet?.enabled && wallet.tokenPrice
                  ? `${wallet.tokenPrice.toLocaleString()} tokens`
                  : "Not set"
              }
            />
            <Setting label="Checkout" value={wallet?.enabled ? "On sale" : "Not on sale yet"} />
          </dl>
        ) : (
          <p className="text-ink text-sm">Free: anyone can enroll.</p>
        )}
        <p className="text-muted-foreground text-xs">
          Owned by {tree.course.orgId ? "an organization" : "a creator"}.
        </p>
      </Panel>
      <aside className="space-y-2">
        <Eyebrow>Card preview</Eyebrow>
        <PreviewCard tree={tree} />
      </aside>
    </div>
  );
};

/* ---------------------------------- media ----------------------------------- */

const MediaSection = ({ tree }: { tree: ReviewCourseTree }) => (
  <div className="space-y-6">
    <SectionHeading
      title="Media"
      hint={
        tree.course.imageUrl
          ? "The creator's cover, as the card and the course page header show it."
          : "No cover uploaded, so a generated cover is used."
      }
    />
    <div className="grid gap-6 lg:grid-cols-[18rem_minmax(0,1fr)]">
      <div className="space-y-2">
        <Eyebrow>Card</Eyebrow>
        <PreviewCard tree={tree} />
      </div>
      <div className="space-y-2">
        <Eyebrow>Course page header</Eyebrow>
        <CatalogueCover
          id={tree.course.id}
          title={tree.course.title}
          imageUrl={tree.course.imageUrl ?? null}
          iconTile
        />
        <p className="font-heading text-ink text-xl">{tree.course.title}</p>
      </div>
    </div>
  </div>
);

/* --------------------------------- decision --------------------------------- */

/** Things that would make a learner's experience broken, gathered from every section. */
const blockersOf = (tree: ReviewCourseTree) => {
  const list: string[] = [];
  if (!tree.course.summary.trim()) list.push("The course has no one-line summary.");
  if (!tree.course.learningOutcomes?.length) list.push("No learning outcomes are listed.");
  if (tree.modules.length === 0) list.push("There are no modules.");
  tree.modules.forEach((m, i) => {
    if (m.lessons.length === 0) list.push(`Module ${i + 1} (${m.title}) has no items.`);
    if (!m.exerciseId) list.push(`Module ${i + 1} (${m.title}) has no exercise.`);
    m.lessons.forEach((l) => {
      const missing = missingContent(l);
      if (missing) list.push(`${l.title}: ${missing.toLowerCase()}.`);
    });
  });
  return list;
};

const MIN_REASON = 10;

const Decision = ({
  tree,
  progress,
  onGo,
  onDecided,
}: {
  tree: ReviewCourseTree;
  progress: Progress;
  onGo: (step: StepId) => void;
  onDecided: () => void;
}) => {
  const router = useRouter();
  const approve = useApproveCourse();
  const reject = useRejectCourse();
  const [reason, setReason] = useState("");
  const [touched, setTouched] = useState(false);

  const unreviewed = SECTIONS.filter((s) => !progress[s.id].reviewed);
  const notes = SECTIONS.filter((s) => progress[s.id].notes.trim()).map(
    (s) => `${s.label}: ${progress[s.id].notes.trim()}`,
  );
  const blockers = blockersOf(tree);
  const trimmed = reason.trim();
  const reasonValid = trimmed.length >= MIN_REASON;
  const busy = approve.isPending || reject.isPending;

  // Start the reason from the section notes the first time there are any.
  useEffect(() => {
    if (!touched && !reason && notes.length) setReason(notes.join("\n\n"));
  }, [notes.length]);

  const done = () => {
    onDecided();
    router.push("/review");
  };

  return (
    <div className="grid gap-6 xl:grid-cols-2">
      <Panel>
        <SectionHeading title="Your review" hint="Every section, as the creator built it." />
        <ul className="divide-hairline divide-y text-sm">
          {SECTIONS.map((s) => (
            <li key={s.id} className="flex items-start gap-3 py-2.5">
              {progress[s.id].reviewed ? (
                <Check className="text-success mt-0.5 size-4 shrink-0" />
              ) : (
                <CircleAlert className="text-warning mt-0.5 size-4 shrink-0" />
              )}
              <div className="min-w-0 flex-1">
                <p className="text-ink font-medium">{s.label}</p>
                <p className="text-muted-foreground whitespace-pre-line">
                  {progress[s.id].notes.trim() ||
                    (progress[s.id].reviewed ? "No notes." : "Not reviewed yet.")}
                </p>
              </div>
              <Button size="sm" variant="ghost" onClick={() => onGo(s.id)}>
                {progress[s.id].reviewed ? "Revisit" : "Review"}
              </Button>
            </li>
          ))}
        </ul>
        {blockers.length > 0 && (
          <div className="border-warning/40 bg-warning-soft/40 space-y-1 rounded-xs border p-3 text-sm">
            <p className="text-ink font-medium">Worth a look before approving</p>
            <ul className="text-muted-foreground list-disc space-y-0.5 pl-5">
              {blockers.slice(0, 8).map((b) => (
                <li key={b}>{b}</li>
              ))}
              {blockers.length > 8 && <li>And {blockers.length - 8} more.</li>}
            </ul>
          </div>
        )}
      </Panel>

      <div className="space-y-6">
        <Panel>
          <SectionHeading
            title="Approve and publish"
            hint="Publishes the course straight away, and records you as the reviewer who let it out."
          />
          {unreviewed.length > 0 && (
            <p className="text-muted-foreground text-sm">
              Review {unreviewed.map((s) => s.label.toLowerCase()).join(", ")} first.
            </p>
          )}
          <Button
            disabled={unreviewed.length > 0 || busy}
            onClick={() => approve.mutate({ courseId: tree.course.id }, { onSuccess: done })}
          >
            <Check className="size-4" />
            {approve.isPending ? "Publishing…" : "Approve & publish"}
          </Button>
        </Panel>

        <Panel>
          <SectionHeading
            title="Send back to the creator"
            hint="The creator sees your reason word for word. It's the only thing that tells them what to change, so a reason is required."
          />
          <div className="space-y-1.5">
            <label htmlFor="reject-reason" className="text-ink text-sm font-medium">
              Reason <span className="text-destructive">*</span>
            </label>
            <Textarea
              id="reject-reason"
              rows={6}
              required
              aria-invalid={touched && !reasonValid}
              aria-describedby="reject-reason-hint"
              value={reason}
              onChange={(e) => {
                setTouched(true);
                setReason(e.target.value);
              }}
              onBlur={() => setTouched(true)}
              placeholder="e.g. Module 2's exercise doesn't cover lessons 3–5, and the cover image is someone else's artwork."
            />
            <p
              id="reject-reason-hint"
              className={cn(
                "text-xs",
                touched && !reasonValid ? "text-destructive" : "text-muted-foreground",
              )}
            >
              {touched && !reasonValid
                ? `Write at least ${MIN_REASON} characters so the creator knows what to fix.`
                : notes.length
                  ? "Started from your section notes. Edit it as you like."
                  : "Say what needs to change and where."}
            </p>
          </div>
          <div className="flex flex-wrap justify-end gap-2">
            {notes.length > 0 && (
              <Button
                variant="ghost"
                onClick={() => {
                  setTouched(true);
                  setReason(notes.join("\n\n"));
                }}
              >
                Use my section notes
              </Button>
            )}
            <Button
              variant="destructive"
              disabled={!reasonValid || busy}
              onClick={() =>
                reject.mutate({ courseId: tree.course.id, reason: trimmed }, { onSuccess: done })
              }
            >
              <X className="size-4" />
              {reject.isPending ? "Sending…" : "Send back"}
            </Button>
          </div>
        </Panel>
      </div>
    </div>
  );
};

/* ---------------------------------- pieces ---------------------------------- */

const Panel = ({ children, className }: { children: React.ReactNode; className?: string }) => (
  <section className={cn("border-hairline bg-card space-y-5 rounded-xs border p-5", className)}>
    {children}
  </section>
);

const SectionHeading = ({ title, hint }: { title: string; hint: string }) => (
  <div>
    <h2 className="font-heading text-ink text-xl">{title}</h2>
    <p className="text-muted-foreground mt-1 text-sm">{hint}</p>
  </div>
);

const Eyebrow = ({ children }: { children: React.ReactNode }) => (
  <p className="text-muted-foreground text-xs font-medium tracking-[0.06em] uppercase">
    {children}
  </p>
);

const Field = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <div className="space-y-1.5">
    <Eyebrow>{label}</Eyebrow>
    {children}
  </div>
);

const Setting = ({ label, value }: { label: string; value: string }) => (
  <div>
    <dt className="text-muted-foreground text-xs">{label}</dt>
    <dd className="text-ink">{value}</dd>
  </div>
);

const Missing = ({ children }: { children: React.ReactNode }) => (
  <p className="text-warning text-sm italic">{children}</p>
);

const Text = ({ value, empty }: { value?: string | null; empty: string }) =>
  value?.trim() ? (
    <p className="text-ink text-sm whitespace-pre-line">{value}</p>
  ) : (
    <Missing>{empty}</Missing>
  );

const Bullets = ({ items, empty }: { items?: string[]; empty: string }) =>
  items && items.length > 0 ? (
    <ul className="text-ink list-disc space-y-1 pl-5 text-sm">
      {items.map((item, i) => (
        <li key={i}>{item}</li>
      ))}
    </ul>
  ) : (
    <Missing>{empty}</Missing>
  );

const ExternalAnchor = ({ href, children }: { href: string; children: React.ReactNode }) => (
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

const PreviewCard = ({ tree }: { tree: ReviewCourseTree }) => {
  const prices = parsePrices(tree.course.pricesJson);
  return (
    <div className="border-hairline bg-card overflow-hidden rounded-xs border">
      <CatalogueThumbnail
        id={tree.course.id}
        title={tree.course.title}
        imageUrl={tree.course.imageUrl ?? null}
      />
      <div className="space-y-2 p-4">
        <p className="font-heading text-ink line-clamp-2 text-lg leading-snug">
          {tree.course.title}
        </p>
        <p className="text-muted-foreground line-clamp-2 text-sm">
          {tree.course.summary || "No summary yet."}
        </p>
        <div className="flex items-center justify-between pt-1">
          <span className="text-primary text-sm font-medium">View course</span>
          {prices && prices.length > 0 ? (
            <Price pricing={pricingFromPrices(prices)} />
          ) : (
            <span className="text-ink text-sm font-medium">Free</span>
          )}
        </div>
      </div>
    </div>
  );
};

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

const platformLabel = (platform?: string | null) => (platform && PLATFORMS[platform]) || "a link";

/** "1h 05m", "12m", "45s", "—". */
const formatDuration = (seconds: number) => {
  if (!seconds || seconds <= 0) return "—";
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  if (h > 0) return `${h}h ${String(m).padStart(2, "0")}m`;
  if (m > 0) return `${m}m`;
  return `${seconds}s`;
};
