"use client";

import {
  ArrowLeft,
  ArrowRight,
  Check,
  CircleAlert,
  GripVertical,
  ImageUp,
  Lock,
  Minus,
  Plus,
} from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Suspense, useMemo, useState } from "react";
import { useTranslations } from "next-intl";

import {
  Badge,
  Button,
  CatalogueCover,
  CatalogueThumbnail,
  ConfirmDestructive,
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
import { ExercisePicker } from "../components/exercise-picker";
import { InlineEdit } from "../components/inline-edit";
import { ModuleEditor } from "../components/module-editor";
import { SortableItem, SortableList } from "../components/sortable";
import {
  DeleteCourseButton,
  TakenDownNotice,
  UnpublishCourseButton,
} from "../components/unpublish-course";
import { useQuizForAuthoring } from "../hooks/assessment";
import {
  NO_FINAL_TEST,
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

/** Builder steps in order; names come from courseBuilder.builder.steps. */
const STEPS = [
  { id: "overview" },
  { id: "curriculum" },
  { id: "pricing" },
  { id: "media" },
  { id: "review" },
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
  const t = useTranslations("courseBuilder.builder");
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
        title={t("notFound")}
        hint={t("notFoundHint")}
        action={
          <Button asChild variant="outline">
            <Link href="/courses">{t("backToCourses")}</Link>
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
          <Button asChild variant="ghost" size="icon" aria-label={t("backToCourses")}>
            <Link href="/courses">
              <ArrowLeft className="size-5" />
            </Link>
          </Button>
          <div className="min-w-0 flex-1">
            <h1 className="font-display text-foreground truncate text-xl font-semibold tracking-tight">
              {tree.course.title}
            </h1>
            <p className="text-foreground-muted text-xs">
              {t("stepOf", { step: stepIndex + 1, total: STEPS.length })} · {t(`steps.${step.id}`)}
            </p>
          </div>
          <div className="hidden sm:block">
            <SaveIndicator />
          </div>
          <CourseStatusBadge status={tree.course.status} />
          {prevStep && (
            <Button variant="outline" onClick={() => go(prevStep.id)}>
              <ArrowLeft className="size-4" />
              {t("back")}
            </Button>
          )}
          {nextStep && (
            <Button onClick={() => go(nextStep.id)}>
              {t(`steps.${nextStep.id}`)}
              <ArrowRight className="size-4" />
            </Button>
          )}
        </div>
        <nav
          aria-label={t("stepsAria")}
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
              {t(`steps.${s.id}`)}
            </button>
          ))}
        </nav>
      </header>

      <TakenDownNotice course={tree.course} />
      {tree.course.orgDeletedAt && (
        <Notice title={t("orgDeletedTitle")}>{t("orgDeletedBody")}</Notice>
      )}
      {frozen && (
        <Notice title={t("frozenTitle")} action={<UnpublishCourseButton course={tree.course} />}>
          {t("frozenBody")}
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
  const t = useTranslations("courseBuilder.builder.overview");
  const update = useUpdateCourse(tree.course.id);
  const { course } = tree;

  return (
    <div className="grid gap-8 xl:grid-cols-3">
      <div className="space-y-6 xl:col-span-2">
        <section className="border-border bg-card space-y-5 rounded-lg border p-5">
          <div className="grid gap-5 lg:grid-cols-2">
            <div className="space-y-1.5">
              <p className="text-foreground text-sm font-medium">{t("title")}</p>
              {frozen ? (
                <p className="font-display text-foreground text-2xl font-semibold tracking-tight">
                  {course.title}
                </p>
              ) : (
                <InlineEdit
                  ariaLabel={t("titleAria")}
                  value={course.title}
                  onCommit={(title) => update.mutate({ title })}
                  className="font-display text-2xl font-semibold tracking-tight"
                />
              )}
            </div>
            <div className="space-y-1.5">
              <p className="text-foreground text-sm font-medium">{t("summary")}</p>
              {frozen ? (
                <p className="text-foreground-muted">{course.summary}</p>
              ) : (
                <InlineEdit
                  ariaLabel={t("summary")}
                  value={course.summary || t("summaryEmpty")}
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
        <p className="text-foreground-muted text-xs font-medium tracking-[0.06em] uppercase">
          {t("cover")}
        </p>
        <CatalogueCover id={course.id} title={course.title} imageUrl={course.imageUrl} iconTile>
          <Button
            size="sm"
            variant="secondary"
            className="absolute right-3 bottom-3"
            onClick={onMedia}
          >
            <ImageUp className="size-4" />
            {course.imageUrl ? t("updateCover") : t("uploadCover")}
          </Button>
        </CatalogueCover>
        {!course.imageUrl && (
          <p className="text-foreground-muted pt-8 text-xs">{t("generatedCover")}</p>
        )}
        <p className="text-foreground-muted pt-2 text-xs font-medium tracking-[0.06em] uppercase">
          {t("cardPreview")}
        </p>
        <PreviewCard tree={tree} />
      </aside>
    </div>
  );
};

/* -------------------------------- curriculum -------------------------------- */

const CurriculumStep = ({ tree, frozen }: { tree: CourseTree; frozen: boolean }) => {
  const t = useTranslations("courseBuilder.builder.curriculum");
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
            {t.rich("missingExercise", {
              modules: missingExercise.map((m) => m.title).join(", "),
              strong: (chunks) => <strong>{chunks}</strong>,
            })}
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
            <EmptyState icon={Plus} title={t("empty")} hint={t("emptyHint")} />
          )}
        </div>

        <aside className="lg:sticky lg:top-0 lg:self-start">
          <div className="border-border bg-card rounded-lg border">
            <div className="border-border flex items-baseline justify-between border-b px-4 py-3">
              <p className="text-foreground text-sm font-semibold">{t("modules")}</p>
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
                            aria-label={t("reorder", { title: module.title })}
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
                            {t("itemCount", { count: module.lessons.length })} ·{" "}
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
                  placeholder={t("newModule")}
                  value={newModuleTitle}
                  onChange={(e) => setNewModuleTitle(e.target.value)}
                  aria-label={t("newModule")}
                />
                <Button
                  type="submit"
                  variant="outline"
                  className="w-full"
                  disabled={!newModuleTitle.trim() || addModule.isPending}
                >
                  <Plus className="size-4" />
                  {t("addModule")}
                </Button>
              </form>
            )}
          </div>
          <p className="text-foreground-muted mt-2 px-1 text-xs">{t("reorderHint")}</p>
          <FinalTestCard tree={tree} frozen={frozen} />
        </aside>
      </div>
    </div>
  );
};

/**
 * The optional end-of-course test: one published quiz learners must pass, after
 * every module, to complete the course. Fixed once published, like the modules.
 */
const FinalTestCard = ({ tree, frozen }: { tree: CourseTree; frozen: boolean }) => {
  const t = useTranslations("courseBuilder.builder.curriculum.finalTest");
  const update = useUpdateCourse(tree.course.id);
  const finalTestId = tree.course.finalTestId ?? null;
  const { data: quiz } = useQuizForAuthoring(finalTestId ?? "");

  return (
    <div className="border-border bg-card mt-4 space-y-3 rounded-lg border p-4">
      <div>
        <p className="text-foreground text-sm font-semibold">
          {t("title")} <span className="text-foreground-muted font-normal">{t("optional")}</span>
        </p>
        <p className="text-foreground-muted mt-1 text-xs">{t("hint")}</p>
      </div>
      <p
        className={cn(
          "truncate text-sm",
          finalTestId ? "text-foreground font-medium" : "text-foreground-muted",
        )}
      >
        {finalTestId ? (quiz?.title ?? t("set")) : t("none")}
      </p>
      {!frozen && (
        <div className="flex flex-wrap gap-2">
          <ExercisePicker
            exerciseId={finalTestId}
            pending={update.isPending}
            onSelect={(quizId) => update.mutate({ finalTestId: quizId })}
            title={t("title")}
            description={t("pickerDescription")}
            trigger={
              <Button type="button" size="sm" variant="outline">
                {finalTestId ? t("change") : t("choose")}
              </Button>
            }
          />
          {finalTestId && (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              disabled={update.isPending}
              onClick={() => update.mutate({ finalTestId: NO_FINAL_TEST })}
            >
              {t("remove")}
            </Button>
          )}
        </div>
      )}
    </div>
  );
};

/* ---------------------------------- pricing --------------------------------- */

const PricingStep = ({ tree }: { tree: CourseTree }) => {
  const t = useTranslations("courseBuilder.builder");
  return (
    <div className="grid gap-8 xl:grid-cols-3">
      <section className="border-border bg-card space-y-6 rounded-lg border p-5 xl:col-span-2">
        <StepHeading title={t("pricing.title")} hint={t("pricing.hint")} />
        <CoursePricing course={tree.course} />
      </section>
      <aside className="space-y-2">
        <p className="text-foreground-muted text-xs font-medium tracking-[0.06em] uppercase">
          {t("overview.cardPreview")}
        </p>
        <PreviewCard tree={tree} />
      </aside>
    </div>
  );
};

const PreviewCard = ({ tree }: { tree: CourseTree }) => {
  const t = useTranslations("courseBuilder.builder.card");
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
          {tree.course.summary || t("noSummary")}
        </p>
        <div className="flex items-center justify-between pt-1">
          <span className="text-primary text-sm font-medium">{t("view")}</span>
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
  const t = useTranslations("courseBuilder.builder.media");
  return (
    <div className="space-y-6">
      <StepHeading title={t("title")} hint={t("hint")} />
      <CourseCover courseId={tree.course.id} imageUrl={tree.course.imageUrl} frozen={frozen} />
      <div className="grid gap-6 lg:grid-cols-[18rem_minmax(0,1fr)]">
        <div className="space-y-2">
          <p className="text-foreground-muted text-xs font-medium tracking-[0.06em] uppercase">
            {t("card")}
          </p>
          <PreviewCard tree={tree} />
        </div>
        <div className="space-y-2">
          <p className="text-foreground-muted text-xs font-medium tracking-[0.06em] uppercase">
            {t("header")}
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
  const t = useTranslations("courseBuilder.builder.review");
  const courseId = tree.course.id;
  const submit = useSubmitForReview(courseId);
  const withdraw = useWithdrawFromReview(courseId);
  const [confirmingWithdraw, setConfirmingWithdraw] = useState(false);
  const orgId = tree.course.orgId;
  const publishToOrg = usePublishOrgCourse(courseId, orgId ?? "");
  const setVisibility = useSetOrgCourseVisibility(courseId, orgId ?? "");
  const isPublic = !!tree.course.isPublic;
  const { data: orgs } = useMyOrgs();
  const orgName = orgs?.find((o) => o.id === orgId)?.name ?? t("yourOrg");
  const status = tree.course.status;

  const checks: { label: string; ok: boolean; required: boolean; step: StepId }[] = [
    {
      label: t("checks.summary"),
      ok: !!tree.course.title && !!tree.course.summary,
      required: false,
      step: "overview",
    },
    {
      label: t("checks.outcomes"),
      ok: tree.course.learningOutcomes.length > 0,
      required: false,
      step: "overview",
    },
    {
      label: t("checks.module"),
      ok: tree.modules.length > 0,
      required: true,
      step: "curriculum",
    },
    {
      label: t("checks.lessons"),
      ok: tree.modules.length > 0 && tree.modules.every((m) => m.lessons.length > 0),
      required: false,
      step: "curriculum",
    },
    {
      label: t("checks.exercises"),
      ok: tree.modules.length > 0 && tree.modules.every((m) => m.exerciseId),
      required: true,
      step: "curriculum",
    },
    { label: t("checks.cover"), ok: !!tree.course.imageUrl, required: false, step: "media" },
  ];
  const canSubmit = status === "draft" && checks.every((c) => c.ok || !c.required);

  return (
    <div className="space-y-6">
      <StepHeading
        title={orgId && !isPublic ? t("checkAndPublish") : t("reviewAndSubmit")}
        hint={
          orgId && !isPublic
            ? t("hintOrgOnly", { org: orgName })
            : orgId
              ? t("hintOrgPublic", { org: orgName })
              : t("hintPublic")
        }
      />

      {orgId && !tree.course.orgDeletedAt && (
        <fieldset className="border-border bg-card space-y-2 rounded-lg border p-4">
          <legend className="text-foreground px-1 text-sm font-medium">{t("who")}</legend>
          {[
            {
              value: false,
              label: t("membersOnly", { org: orgName }),
              hint: t("membersOnlyHint"),
            },
            {
              value: true,
              label: t("everyone"),
              hint: t("everyoneHint"),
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
            <p className="text-warning text-sm">{t("pending", { org: orgName })}</p>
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
                  {check.required ? t("required") : t("recommended")}
                </Badge>
                <Button size="sm" variant="ghost" onClick={() => onGo(check.step)}>
                  {t("fix")}
                </Button>
              </>
            )}
          </li>
        ))}
        {/* For information only: the test is optional, so there is nothing to fix. */}
        <li className="flex items-center gap-3 px-4 py-3">
          <span
            className={cn(
              "grid size-6 shrink-0 place-items-center rounded-full",
              tree.course.finalTestId
                ? "bg-success-soft text-success"
                : "bg-muted text-foreground-subtle",
            )}
          >
            {tree.course.finalTestId ? (
              <Check className="size-3.5" />
            ) : (
              <Minus className="size-3.5" />
            )}
          </span>
          <span className="text-foreground min-w-0 flex-1 text-sm">
            {tree.course.finalTestId ? t("finalTest.set") : t("finalTest.none")}
          </span>
        </li>
      </ul>

      {status === "review" ? (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-foreground-muted text-sm">{t("inReview")}</p>
          <Button
            variant="outline"
            disabled={withdraw.isPending}
            onClick={() => setConfirmingWithdraw(true)}
          >
            {withdraw.isPending ? t("withdrawing") : t("withdraw")}
          </Button>
          <ConfirmDestructive
            open={confirmingWithdraw}
            onOpenChange={setConfirmingWithdraw}
            title={t("withdrawTitle")}
            description={t("withdrawBody")}
            confirmLabel={t("holdToWithdraw")}
            pending={withdraw.isPending}
            onConfirm={() =>
              withdraw.mutate(undefined, { onSuccess: () => setConfirmingWithdraw(false) })
            }
          />
        </div>
      ) : status === "draft" && orgId && !isPublic ? (
        <Button
          size="lg"
          disabled={!canSubmit || publishToOrg.isPending}
          onClick={() => publishToOrg.mutate()}
        >
          {publishToOrg.isPending ? t("publishing") : t("publishTo", { org: orgName })}
        </Button>
      ) : status === "draft" ? (
        <Button size="lg" disabled={!canSubmit || submit.isPending} onClick={() => submit.mutate()}>
          {submit.isPending ? t("submitting") : t("submit")}
        </Button>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-foreground-muted text-sm">{t("fixed", { status })}</p>
          {status === "published" && <UnpublishCourseButton course={tree.course} />}
        </div>
      )}
      <div className="flex justify-end">
        <DeleteCourseButton course={tree.course} />
      </div>
    </div>
  );
};
