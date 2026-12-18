"use client";

import {
  ArrowLeft,
  ArrowRight,
  Check,
  CircleAlert,
  GripVertical,
  ImageUp,
  Lock,
  Plus,
} from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Suspense, useMemo, useState } from "react";

import {
  Badge,
  Button,
  CatalogueCover,
  CatalogueThumbnail,
  EmptyState,
  Input,
  Loader,
  Price,
  cn,
  listParam,
  parsePrices,
  pricingFromPrices,
  useListParams,
} from "@datarango/ui";

import { SaveIndicator } from "../components/builder/save-indicator";
import { CourseCover } from "../components/course-cover";
import { CourseOverviewEditor } from "../components/course-overview-editor";
import { CoursePricing } from "../components/course-pricing";
import { CourseStatusBadge } from "../components/course-status-badge";
import { InlineEdit } from "../components/inline-edit";
import { ModuleEditor } from "../components/module-editor";
import { SortableItem, SortableList } from "../components/sortable";
import {
  DeleteCourseButton,
  TakenDownNotice,
  UnpublishCourseButton,
} from "../components/unpublish-course";
import {
  useAddModule,
  useCourseTree,
  useRemoveModule,
  useReorderModules,
  useMyOrgs,
  usePublishOrgCourse,
  useSetOrgCourseVisibility,
  useSubmitForReview,
  useUpdateCourse,
  useWithdrawFromReview,
  type CourseTree,
} from "../hooks/catalog";
import { formatDuration } from "../lib/media-platforms";

const STEPS = [
  { id: "overview", label: "Overview" },
  { id: "curriculum", label: "Curriculum" },
  { id: "pricing", label: "Pricing & access" },
  { id: "media", label: "Media" },
  { id: "review", label: "Review & submit" },
] as const;
type StepId = (typeof STEPS)[number]["id"];

/** Course builder, inside the studio shell, using the full width. */
export function CourseBuilderPage() {
  return (
    <Suspense fallback={<Loader />}>
      <CourseBuilder />
    </Suspense>
  );
}

const CourseBuilder = () => {
  const { courseId } = useParams<{ courseId: string }>();
  const { data: tree, isLoading } = useCourseTree(courseId);
  const { params, set } = useListParams({
    step: listParam.oneOf(
      STEPS.map((s) => s.id),
      "overview",
    ),
  });

  if (isLoading) return <Loader />;
  if (!tree) {
    return (
      <EmptyState
        className="m-auto"
        icon={CircleAlert}
        title="Course not found"
        hint="It may have been deleted."
        action={
          <Button asChild variant="outline">
            <Link href="/courses">Back to courses</Link>
          </Button>
        }
      />
    );
  }

  const stepIndex = STEPS.findIndex((s) => s.id === params.step);
  const step = STEPS[stepIndex]!;
  const nextStep = STEPS[stepIndex + 1];
  const prevStep = STEPS[stepIndex - 1];
  const go = (id: StepId) => set({ step: id });
  const frozen = tree.course.status === "published";

  return (
    <div className="space-y-6">
      <header className="space-y-4">
        <div className="flex flex-wrap items-center gap-3">
          <Button asChild variant="ghost" size="icon" aria-label="Back to courses">
            <Link href="/courses">
              <ArrowLeft className="size-5" />
            </Link>
          </Button>
          <div className="min-w-0 flex-1">
            <h1 className="font-display text-foreground truncate text-xl font-semibold tracking-tight">
              {tree.course.title}
            </h1>
            <p className="text-foreground-muted text-xs">
              Step {stepIndex + 1} of {STEPS.length} · {step.label}
            </p>
          </div>
          <div className="hidden sm:block">
            <SaveIndicator />
          </div>
          <CourseStatusBadge status={tree.course.status} />
          {prevStep && (
            <Button variant="outline" onClick={() => go(prevStep.id)}>
              <ArrowLeft className="size-4" />
              Back
            </Button>
          )}
          {nextStep && (
            <Button onClick={() => go(nextStep.id)}>
              {nextStep.label}
              <ArrowRight className="size-4" />
            </Button>
          )}
        </div>
        <nav
          aria-label="Builder steps"
          className="border-border flex gap-1 overflow-x-auto border-b"
        >
          {STEPS.map((s, i) => (
            <button
              key={s.id}
              type="button"
              onClick={() => go(s.id)}
              aria-current={s.id === step.id ? "step" : undefined}
              className={cn(
                "-mb-px flex shrink-0 items-center gap-2 border-b-2 px-3 py-2.5 text-sm transition-colors",
                s.id === step.id
                  ? "border-primary text-foreground font-medium"
                  : "text-foreground-muted hover:text-foreground border-transparent",
              )}
            >
              <span
                className={cn(
                  "grid size-5 place-items-center rounded-full text-[0.6875rem] tabular-nums",
                  i < stepIndex
                    ? "bg-primary text-primary-foreground"
                    : s.id === step.id
                      ? "bg-primary-soft text-primary"
                      : "bg-muted text-foreground-muted",
                )}
              >
                {i < stepIndex ? <Check className="size-3" /> : i + 1}
              </span>
              {s.label}
            </button>
          ))}
        </nav>
      </header>

      <TakenDownNotice course={tree.course} />
      {frozen && (
        <Notice
          title="Published, so the structure is fixed"
          action={<UnpublishCourseButton course={tree.course} />}
        >
          Modules, items and the title can&apos;t change on a published course. To change them,
          unpublish it first: that&apos;s possible once nobody is part-way through. The description
          and the price stay editable.
        </Notice>
      )}
      {step.id === "overview" && (
        <OverviewStep tree={tree} frozen={frozen} onMedia={() => go("media")} />
      )}
      {step.id === "curriculum" && <CurriculumStep tree={tree} frozen={frozen} />}
      {step.id === "pricing" && <PricingStep tree={tree} />}
      {step.id === "media" && <MediaStep tree={tree} frozen={frozen} />}
      {step.id === "review" && <ReviewStep tree={tree} onGo={go} />}
    </div>
  );
};

const Notice = ({
  title,
  children,
  action,
}: {
  title: string;
  children: React.ReactNode;
  action?: React.ReactNode;
}) => (
  <div className="border-border bg-muted/50 flex flex-wrap items-start gap-3 rounded-lg border px-4 py-3 text-sm">
    <div className="min-w-0 flex-1">
      <p className="text-foreground font-medium">{title}</p>
      <p className="text-foreground-muted mt-1">{children}</p>
    </div>
    {action}
  </div>
);

const StepHeading = ({ title, hint }: { title: string; hint: string }) => (
  <div>
    <h2 className="font-display text-foreground text-2xl font-semibold tracking-tight">{title}</h2>
    <p className="text-foreground-muted mt-1 text-sm">{hint}</p>
  </div>
);

/* --------------------------------- overview --------------------------------- */

const OverviewStep = ({
  tree,
  frozen,
  onMedia,
}: {
  tree: CourseTree;
  frozen: boolean;
  onMedia: () => void;
}) => {
  const update = useUpdateCourse(tree.course.id);
  const { course } = tree;

  return (
    <div className="grid gap-8 xl:grid-cols-3">
      <div className="space-y-6 xl:col-span-2">
        <section className="border-border bg-card space-y-5 rounded-lg border p-5">
          <div className="grid gap-5 lg:grid-cols-2">
            <div className="space-y-1.5">
              <p className="text-foreground text-sm font-medium">Title</p>
              {frozen ? (
                <p className="font-display text-foreground text-2xl font-semibold tracking-tight">
                  {course.title}
                </p>
              ) : (
                <InlineEdit
                  ariaLabel="Course title"
                  value={course.title}
                  onCommit={(title) => update.mutate({ title })}
                  className="font-display text-2xl font-semibold tracking-tight"
                />
              )}
            </div>
            <div className="space-y-1.5">
              <p className="text-foreground text-sm font-medium">One-line summary</p>
              {frozen ? (
                <p className="text-foreground-muted">{course.summary}</p>
              ) : (
                <InlineEdit
                  ariaLabel="One-line summary"
                  value={course.summary || "Add a one-line summary"}
                  onCommit={(summary) => update.mutate({ summary })}
                  className="text-foreground-muted"
                />
              )}
            </div>
          </div>
        </section>
        <section className="border-border bg-card rounded-lg border p-5">
          <CourseOverviewEditor course={course} />
        </section>
      </div>

      <aside className="space-y-4">
        <p className="text-foreground-subtle text-xs font-medium tracking-[0.06em] uppercase">
          Cover
        </p>
        <CatalogueCover id={course.id} title={course.title} imageUrl={course.imageUrl} iconTile>
          <Button
            size="sm"
            variant="secondary"
            className="absolute right-3 bottom-3"
            onClick={onMedia}
          >
            <ImageUp className="size-4" />
            {course.imageUrl ? "Update cover" : "Upload a cover"}
          </Button>
        </CatalogueCover>
        {!course.imageUrl && (
          <p className="text-foreground-muted pt-8 text-xs">
            Using a generated cover. Upload your own on the Media step.
          </p>
        )}
        <p className="text-foreground-subtle pt-2 text-xs font-medium tracking-[0.06em] uppercase">
          Card preview
        </p>
        <PreviewCard tree={tree} />
      </aside>
    </div>
  );
};

/* -------------------------------- curriculum -------------------------------- */

const CurriculumStep = ({ tree, frozen }: { tree: CourseTree; frozen: boolean }) => {
  const courseId = tree.course.id;
  const addModule = useAddModule(courseId);
  const removeModule = useRemoveModule(courseId);
  const reorderModules = useReorderModules(courseId);
  const [newModuleTitle, setNewModuleTitle] = useState("");
  const [pendingOrder, setPendingOrder] = useState<string[] | null>(null);
  const { params, set } = useListParams({ module: listParam.string() });

  // A pending drag order wins until the refetch lands; a changed module set
  // makes it stale, so the server list takes over.
  const modules = useMemo(() => {
    if (!pendingOrder) return tree.modules;
    const byId = new Map(tree.modules.map((m) => [m.id, m]));
    const ordered = pendingOrder.flatMap((id) => byId.get(id) ?? []);
    return ordered.length === tree.modules.length ? ordered : tree.modules;
  }, [tree.modules, pendingOrder]);

  const selectedIndex = Math.max(
    0,
    modules.findIndex((m) => m.id === params.module),
  );
  const selected = modules[selectedIndex];
  const missingExercise = modules.filter((m) => !m.exerciseId);
  const totalSeconds = modules.reduce((sum, m) => sum + (m.durationSeconds ?? 0), 0);

  const reorder = (idsInOrder: string[]) => {
    setPendingOrder(idsInOrder);
    reorderModules.mutate(
      { moduleIdsInOrder: idsInOrder },
      { onSettled: () => setPendingOrder(null) },
    );
  };

  const submitModule = (e: React.FormEvent) => {
    e.preventDefault();
    const title = newModuleTitle.trim();
    if (!title) return;
    addModule.mutate(
      { title, summary: "", position: modules.length },
      {
        onSuccess: (m) => {
          setNewModuleTitle("");
          set({ module: m.id });
        },
      },
    );
  };

  return (
    <div className="space-y-6">
      {modules.length > 0 && missingExercise.length > 0 && (
        <div
          role="status"
          className="bg-warning-soft text-warning flex gap-2 rounded-lg px-4 py-3 text-sm"
        >
          <CircleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          <p>
            Every module needs an end-of-module exercise before you can submit. Missing on{" "}
            <strong>{missingExercise.map((m) => m.title).join(", ")}</strong>.
          </p>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-4">
        <div className="min-w-0 lg:col-span-3">
          {selected ? (
            <ModuleEditor
              key={selected.id}
              courseId={courseId}
              module={selected}
              index={selectedIndex}
              earlier={modules.slice(0, selectedIndex)}
              frozen={frozen}
              onRemove={() => {
                removeModule.mutate({ moduleId: selected.id });
                set({ module: "" });
              }}
            />
          ) : (
            <EmptyState
              icon={Plus}
              title="No modules yet"
              hint="Add your first module on the right to start laying out the course."
            />
          )}
        </div>

        <aside className="lg:sticky lg:top-0 lg:self-start">
          <div className="border-border bg-card rounded-lg border">
            <div className="border-border flex items-baseline justify-between border-b px-4 py-3">
              <p className="text-foreground text-sm font-semibold">Modules</p>
              <p className="text-foreground-muted text-xs">
                {modules.length} · {formatDuration(totalSeconds)}
              </p>
            </div>
            {modules.length > 0 && (
              <SortableList ids={modules.map((m) => m.id)} onReorder={reorder}>
                {modules.map((module, index) => (
                  <SortableItem key={module.id} id={module.id}>
                    {(handle) => (
                      <div
                        className={cn(
                          "border-border flex items-center gap-1 border-b px-2 py-2 last:border-b-0",
                          module.id === selected?.id && "bg-primary-soft",
                        )}
                      >
                        {!frozen && (
                          <button
                            type="button"
                            className="text-foreground-muted hover:text-foreground cursor-grab rounded-sm p-1 active:cursor-grabbing"
                            aria-label={`Reorder ${module.title}`}
                            {...handle}
                          >
                            <GripVertical className="size-4" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => set({ module: module.id })}
                          aria-current={module.id === selected?.id ? "true" : undefined}
                          className="min-w-0 flex-1 px-1 text-left"
                        >
                          <span className="text-foreground flex items-center gap-1.5 text-sm font-medium">
                            <span className="text-foreground-muted text-xs tabular-nums">
                              {String(index + 1).padStart(2, "0")}
                            </span>
                            <span className="truncate">{module.title}</span>
                          </span>
                          <span className="text-foreground-muted flex items-center gap-1.5 text-xs">
                            {module.lessons.length} item{module.lessons.length === 1 ? "" : "s"} ·{" "}
                            {formatDuration(module.durationSeconds)}
                            {module.prerequisiteModuleIds.length > 0 && <Lock className="size-3" />}
                            {!module.exerciseId && <CircleAlert className="text-warning size-3" />}
                          </span>
                        </button>
                      </div>
                    )}
                  </SortableItem>
                ))}
              </SortableList>
            )}
            {!frozen && (
              <form onSubmit={submitModule} className="border-border space-y-2 border-t p-3">
                <Input
                  placeholder="New module title"
                  value={newModuleTitle}
                  onChange={(e) => setNewModuleTitle(e.target.value)}
                  aria-label="New module title"
                />
                <Button
                  type="submit"
                  variant="outline"
                  className="w-full"
                  disabled={!newModuleTitle.trim() || addModule.isPending}
                >
                  <Plus className="size-4" />
                  Add module
                </Button>
              </form>
            )}
          </div>
          <p className="text-foreground-muted mt-2 px-1 text-xs">
            Drag to reorder. A module can only require modules above it.
          </p>
        </aside>
      </div>
    </div>
  );
};

/* ---------------------------------- pricing --------------------------------- */

const PricingStep = ({ tree }: { tree: CourseTree }) => {
  return (
    <div className="grid gap-8 xl:grid-cols-3">
      <section className="border-border bg-card space-y-6 rounded-lg border p-5 xl:col-span-2">
        <StepHeading
          title="Pricing and access"
          hint="Free, or one price that learners and organizations pay in cash or tokens. A new price applies to the next buyer only."
        />
        <CoursePricing course={tree.course} />
      </section>
      <aside className="space-y-2">
        <p className="text-foreground-subtle text-xs font-medium tracking-[0.06em] uppercase">
          Card preview
        </p>
        <PreviewCard tree={tree} />
      </aside>
    </div>
  );
};

const PreviewCard = ({ tree }: { tree: CourseTree }) => {
  const prices = parsePrices(tree.course.pricesJson);
  return (
    <div className="border-border bg-card overflow-hidden rounded-lg border">
      <CatalogueThumbnail
        id={tree.course.id}
        title={tree.course.title}
        imageUrl={tree.course.imageUrl}
      />
      <div className="space-y-2 p-4">
        <p className="font-display text-foreground line-clamp-2 text-lg leading-snug font-semibold">
          {tree.course.title}
        </p>
        <p className="text-foreground-muted line-clamp-2 text-sm">
          {tree.course.summary || "No summary yet."}
        </p>
        <div className="flex items-center justify-between pt-1">
          <span className="text-primary text-sm font-medium">View course</span>
          {/* Same source as the learner's catalogue card: the course's own prices.
            A token price only shows on the course page. */}
          {prices && <Price pricing={pricingFromPrices(prices)} />}
        </div>
      </div>
    </div>
  );
};

/* ----------------------------------- media ---------------------------------- */

const MediaStep = ({ tree, frozen }: { tree: CourseTree; frozen: boolean }) => {
  return (
    <div className="space-y-6">
      <StepHeading
        title="Media"
        hint="One image serves as both the 3:1 cover and the 4:3 card thumbnail, cropped to fit. Without one, a generated cover is used."
      />
      <CourseCover courseId={tree.course.id} imageUrl={tree.course.imageUrl} frozen={frozen} />
      <div className="grid gap-6 lg:grid-cols-[18rem_minmax(0,1fr)]">
        <div className="space-y-2">
          <p className="text-foreground-subtle text-xs font-medium tracking-[0.06em] uppercase">
            Card
          </p>
          <PreviewCard tree={tree} />
        </div>
        <div className="space-y-2">
          <p className="text-foreground-subtle text-xs font-medium tracking-[0.06em] uppercase">
            Course page header
          </p>
          <CatalogueCover
            id={tree.course.id}
            title={tree.course.title}
            imageUrl={tree.course.imageUrl}
            iconTile
          />
          <p className="font-display text-foreground text-xl font-semibold">{tree.course.title}</p>
        </div>
      </div>
    </div>
  );
};

/* ---------------------------------- review ---------------------------------- */

const ReviewStep = ({ tree, onGo }: { tree: CourseTree; onGo: (step: StepId) => void }) => {
  const courseId = tree.course.id;
  const submit = useSubmitForReview(courseId);
  const withdraw = useWithdrawFromReview(courseId);
  const orgId = tree.course.orgId;
  const publishToOrg = usePublishOrgCourse(courseId, orgId ?? "");
  const setVisibility = useSetOrgCourseVisibility(courseId, orgId ?? "");
  const isPublic = !!tree.course.isPublic;
  const { data: orgs } = useMyOrgs();
  const orgName = orgs?.find((o) => o.id === orgId)?.name ?? "your organization";
  const status = tree.course.status;

  const checks: { label: string; ok: boolean; required: boolean; step: StepId }[] = [
    {
      label: "Title and one-line summary",
      ok: !!tree.course.title && !!tree.course.summary,
      required: false,
      step: "overview",
    },
    {
      label: "What learners will achieve",
      ok: tree.course.learningOutcomes.length > 0,
      required: false,
      step: "overview",
    },
    {
      label: "At least one module",
      ok: tree.modules.length > 0,
      required: true,
      step: "curriculum",
    },
    {
      label: "Every module has lessons",
      ok: tree.modules.length > 0 && tree.modules.every((m) => m.lessons.length > 0),
      required: false,
      step: "curriculum",
    },
    {
      label: "Every module ends in an exercise",
      ok: tree.modules.length > 0 && tree.modules.every((m) => m.exerciseId),
      required: true,
      step: "curriculum",
    },
    { label: "Your own cover image", ok: !!tree.course.imageUrl, required: false, step: "media" },
  ];
  const canSubmit = status === "draft" && checks.every((c) => c.ok || !c.required);

  return (
    <div className="space-y-6">
      <StepHeading
        title={orgId && !isPublic ? "Check & publish" : "Review & submit"}
        hint={
          orgId && !isPublic
            ? `This course is for ${orgName}'s members only. Publishing makes it available to them straight away, with no Datarango review, and it can then be assigned from the console.`
            : orgId
              ? `Anyone can find a public course, so a Datarango reviewer approves it first. ${orgName}'s members get it once it's approved.`
              : "A reviewer approving the course is what publishes it. You'll be notified either way, and a rejection comes with a reason."
        }
      />

      {orgId && (
        <fieldset className="border-border bg-card space-y-2 rounded-lg border p-4">
          <legend className="text-foreground px-1 text-sm font-medium">Who can take it</legend>
          {[
            {
              value: false,
              label: `${orgName} members only`,
              hint: "Published straight away, no review.",
            },
            {
              value: true,
              label: "Everyone",
              hint: "Listed publicly after a Datarango review.",
            },
          ].map((option) => (
            <label key={String(option.value)} className="flex cursor-pointer items-start gap-3">
              <input
                type="radio"
                name="org-visibility"
                className="mt-1"
                checked={isPublic === option.value}
                disabled={setVisibility.isPending}
                onChange={() => setVisibility.mutate({ isPublic: option.value })}
              />
              <span>
                <span className="text-foreground block text-sm">{option.label}</span>
                <span className="text-foreground-muted block text-xs">{option.hint}</span>
              </span>
            </label>
          ))}
          {tree.course.publicRequested && (
            <p className="text-warning text-sm">
              Live for {orgName}, and waiting for review before it&apos;s listed publicly.
            </p>
          )}
        </fieldset>
      )}

      <ul className="border-border bg-card divide-border divide-y rounded-lg border">
        {checks.map((check) => (
          <li key={check.label} className="flex items-center gap-3 px-4 py-3">
            <span
              className={cn(
                "grid size-6 shrink-0 place-items-center rounded-full",
                check.ok
                  ? "bg-success-soft text-success"
                  : check.required
                    ? "bg-warning-soft text-warning"
                    : "bg-muted text-foreground-subtle",
              )}
            >
              {check.ok ? <Check className="size-3.5" /> : <CircleAlert className="size-3.5" />}
            </span>
            <span className="text-foreground min-w-0 flex-1 text-sm">{check.label}</span>
            {!check.ok && (
              <>
                <Badge tone={check.required ? "warning" : "neutral"} appearance="soft" size="sm">
                  {check.required ? "Required" : "Recommended"}
                </Badge>
                <Button size="sm" variant="ghost" onClick={() => onGo(check.step)}>
                  Fix
                </Button>
              </>
            )}
          </li>
        ))}
      </ul>

      {status === "review" ? (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-foreground-muted text-sm">
            With the review team. You can keep editing; the checks run again when a reviewer
            decides.
          </p>
          <Button variant="outline" disabled={withdraw.isPending} onClick={() => withdraw.mutate()}>
            {withdraw.isPending ? "Withdrawing…" : "Withdraw to draft"}
          </Button>
        </div>
      ) : status === "draft" && orgId && !isPublic ? (
        <Button
          size="lg"
          disabled={!canSubmit || publishToOrg.isPending}
          onClick={() => publishToOrg.mutate()}
        >
          {publishToOrg.isPending ? "Publishing…" : `Publish to ${orgName}`}
        </Button>
      ) : status === "draft" ? (
        <Button size="lg" disabled={!canSubmit || submit.isPending} onClick={() => submit.mutate()}>
          {submit.isPending ? "Submitting…" : "Submit for review"}
        </Button>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-foreground-muted text-sm">
            This course is {status}. To change its structure, unpublish it first.
          </p>
          {status === "published" && <UnpublishCourseButton course={tree.course} />}
        </div>
      )}
      <div className="flex justify-end">
        <DeleteCourseButton course={tree.course} />
      </div>
    </div>
  );
};
