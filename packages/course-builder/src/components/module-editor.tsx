"use client";

import { useEffect, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { ChevronDown, GripVertical, Library, Lock, Plus, Timer, Trash2 } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";

import { useScopedApi } from "@datarango/api";

import {
  Badge,
  Button,
  Checkbox,
  ConfirmDestructive,
  Input,
  Label,
  cn,
  toast,
} from "@datarango/ui";

import { BulletField } from "./course-overview-editor";
import { ExercisePicker } from "./exercise-picker";
import { LESSON_KINDS, LessonEditor, Toggle, kindInfo, useKindText } from "./lesson-editor";
import { MarkdownEditor } from "./markdown-editor";
import { MediaLibraryPicker, type MediaAsset } from "@datarango/media";
import { SortableItem, SortableList } from "./sortable";
import {
  useAddLesson,
  useRemoveLesson,
  useReorderLessons,
  useUpdateModule,
  courseTreeKey,
  type CourseTreeModule,
  type LessonKind,
  type ModuleInput,
} from "../hooks/catalog";
import { formatDuration } from "../lib/media-platforms";

interface Draft {
  title: string;
  summary: string;
  description: string;
  objectives: string[];
  prerequisiteModuleIds: string[];
  unlockAfterDays: string;
  isPreview: boolean;
  requireAllRequiredItems: boolean;
  exercisePassScore: string;
  exerciseMaxAttempts: string;
  rewardTokens: string;
}

const draftOf = (m: CourseTreeModule): Draft => ({
  title: m.title,
  summary: m.summary,
  description: m.description ?? "",
  objectives: m.objectives ?? [],
  prerequisiteModuleIds: m.prerequisiteModuleIds ?? [],
  unlockAfterDays: m.unlockAfterDays ? String(m.unlockAfterDays) : "",
  isPreview: m.isPreview,
  requireAllRequiredItems: m.requireAllRequiredItems,
  exercisePassScore: m.exercisePassScore ? String(m.exercisePassScore) : "",
  exerciseMaxAttempts: m.exerciseMaxAttempts ? String(m.exerciseMaxAttempts) : "",
  rewardTokens: m.rewardTokens ? String(m.rewardTokens) : "",
});

const inputOf = (moduleId: string, d: Draft): ModuleInput => ({
  moduleId,
  title: d.title.trim(),
  summary: d.summary.trim(),
  description: d.description,
  objectives: d.objectives.map((o) => o.trim()).filter(Boolean),
  prerequisiteModuleIds: d.prerequisiteModuleIds,
  // 0 clears a number on the server.
  unlockAfterDays: Number(d.unlockAfterDays) || 0,
  isPreview: d.isPreview,
  requireAllRequiredItems: d.requireAllRequiredItems,
  exercisePassScore: Number(d.exercisePassScore) || 0,
  exerciseMaxAttempts: Number(d.exerciseMaxAttempts) || 0,
  rewardTokens: Number(d.rewardTokens) || 0,
});

const wholeIn = (value: string, min: number, max: number) =>
  value.trim() === "" ||
  (Number.isInteger(Number(value)) && Number(value) >= min && Number(value) <= max);

/**
 * The form for one module: what it covers, its items, when it opens and how
 * it's completed. Items save on their own; the module's fields save together.
 */
export const ModuleEditor = ({
  courseId,
  module,
  index,
  earlier,
  frozen,
  onRemove,
}: {
  courseId: string;
  module: CourseTreeModule;
  index: number;
  /** Modules before this one: the only ones it may require. */
  earlier: CourseTreeModule[];
  frozen: boolean;
  onRemove: () => void;
}) => {
  const t = useTranslations("courseBuilder.module");
  const update = useUpdateModule(courseId);
  const [draft, setDraft] = useState<Draft>(() => draftOf(module));
  const [confirming, setConfirming] = useState<"delete" | "discard" | null>(null);

  useEffect(() => {
    setDraft(draftOf(module));
  }, [module.id, JSON.stringify(draftOf(module))]);

  const set = <K extends keyof Draft>(key: K, value: Draft[K]) =>
    setDraft((d) => ({ ...d, [key]: value }));

  const dirty =
    JSON.stringify(inputOf(module.id, draft)) !==
    JSON.stringify(inputOf(module.id, draftOf(module)));

  const problem = !draft.title.trim()
    ? t("problems.title")
    : !wholeIn(draft.unlockAfterDays, 0, 365)
      ? t("problems.unlock")
      : !wholeIn(draft.exercisePassScore, 0, 100)
        ? t("problems.passMark")
        : !wholeIn(draft.exerciseMaxAttempts, 0, 100)
          ? t("problems.attempts")
          : !wholeIn(draft.rewardTokens, 0, 10000)
            ? t("problems.reward")
            : null;

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    if (!dirty || problem || frozen) return;
    update.mutate(inputOf(module.id, draft), {
      onSuccess: () => undefined,
    });
  };

  const togglePrereq = (id: string, on: boolean) =>
    set(
      "prerequisiteModuleIds",
      on
        ? [...draft.prerequisiteModuleIds, id]
        : draft.prerequisiteModuleIds.filter((x) => x !== id),
    );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <span className="text-foreground-muted text-sm tabular-nums">
          {t("number", { number: String(index + 1).padStart(2, "0") })}
        </span>
        <Badge tone="neutral" appearance="soft" className="gap-1">
          <Timer className="size-3" />
          {formatDuration(module.durationSeconds)}
        </Badge>
        <Badge tone="neutral" appearance="soft">
          {t("itemCount", { count: module.lessons.length })}
        </Badge>
        {module.prerequisiteModuleIds.length > 0 && (
          <Badge tone="info" appearance="soft" className="gap-1">
            <Lock className="size-3" />
            {t("requiresCount", { count: module.prerequisiteModuleIds.length })}
          </Badge>
        )}
        <span className="flex-1" />
        {!frozen && (
          <Button type="button" variant="ghost" size="sm" onClick={() => setConfirming("delete")}>
            <Trash2 className="size-4" />
            {t("delete")}
          </Button>
        )}
      </div>

      <ConfirmDestructive
        open={confirming === "delete"}
        onOpenChange={(o) => !o && setConfirming(null)}
        title={t("deleteTitle", { title: module.title })}
        description={t("deleteBody")}
        mode="type"
        phrase={module.title}
        confirmLabel={t("delete")}
        onConfirm={() => {
          setConfirming(null);
          onRemove();
        }}
      />
      <ConfirmDestructive
        open={confirming === "discard"}
        onOpenChange={(o) => !o && setConfirming(null)}
        title={t("discardTitle")}
        description={t("discardBody")}
        confirmLabel={t("holdToDiscard")}
        onConfirm={() => {
          setConfirming(null);
          setDraft(draftOf(module));
        }}
      />

      <form onSubmit={save} className="space-y-6">
        <Card>
          <div className="grid gap-4 lg:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="module-title">{t("title")}</Label>
              <Input
                id="module-title"
                value={draft.title}
                disabled={frozen}
                onChange={(e) => set("title", e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="module-summary">{t("summary")}</Label>
              <Input
                id="module-summary"
                placeholder={t("summaryPlaceholder")}
                value={draft.summary}
                disabled={frozen}
                onChange={(e) => set("summary", e.target.value)}
              />
            </div>
            <div className="space-y-1.5 lg:col-span-2">
              <Label>{t("description")}</Label>
              <MarkdownEditor
                value={draft.description}
                onChange={(v) => set("description", v)}
                editable={!frozen}
                minHeight="8rem"
                placeholder={t("descriptionPlaceholder")}
                ariaLabel={t("descriptionAria")}
              />
            </div>
            <div className="lg:col-span-2">
              <BulletField
                id="module-objectives"
                label={t("objectives")}
                hint={t("objectivesHint")}
                addLabel={t("addObjective")}
                max={10}
                entries={draft.objectives}
                onChange={(v) => set("objectives", v)}
              />
            </div>
          </div>
        </Card>

        <Card title={t("access")}>
          <div className="grid gap-4 lg:grid-cols-2">
            <div className="space-y-2">
              <Label>{t("requires")}</Label>
              {earlier.length === 0 ? (
                <p className="text-foreground-muted text-xs">{t("firstModule")}</p>
              ) : (
                <ul className="border-border divide-border max-h-52 divide-y overflow-y-auto rounded-md border">
                  {earlier.map((m) => (
                    <li key={m.id}>
                      <label className="flex cursor-pointer items-center gap-3 px-3 py-2 text-sm">
                        <Checkbox
                          checked={draft.prerequisiteModuleIds.includes(m.id)}
                          disabled={frozen}
                          onCheckedChange={(v) => togglePrereq(m.id, v === true)}
                        />
                        <span className="text-foreground-muted w-6 text-xs tabular-nums">
                          {String(m.position + 1).padStart(2, "0")}
                        </span>
                        <span className="text-foreground min-w-0 flex-1 truncate">{m.title}</span>
                      </label>
                    </li>
                  ))}
                </ul>
              )}
              <p className="text-foreground-muted text-xs">{t("requiresHint")}</p>
            </div>
            <div className="space-y-3">
              <div className="space-y-1.5">
                <Label htmlFor="unlock-days">{t("unlockAfter")}</Label>
                <Input
                  id="unlock-days"
                  type="number"
                  min={0}
                  max={365}
                  placeholder={t("unlockNow")}
                  value={draft.unlockAfterDays}
                  disabled={frozen}
                  onChange={(e) => set("unlockAfterDays", e.target.value)}
                />
              </div>
              <Toggle
                label={t("preview")}
                hint={t("previewHint")}
                checked={draft.isPreview}
                disabled={frozen}
                onChange={(v) => set("isPreview", v)}
              />
              <Toggle
                label={t("requireAll")}
                hint={t("requireAllHint")}
                checked={draft.requireAllRequiredItems}
                disabled={frozen}
                onChange={(v) => set("requireAllRequiredItems", v)}
              />
            </div>
          </div>
        </Card>

        <Card title={t("exerciseAndReward")}>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <div className="space-y-1.5">
              <Label>{t("exercise")}</Label>
              <div className="pt-1">
                {frozen ? (
                  <Badge tone={module.exerciseId ? "success" : "warning"} appearance="soft">
                    {module.exerciseId ? t("exerciseSet") : t("noExercise")}
                  </Badge>
                ) : (
                  <ExercisePicker
                    moduleTitle={module.title}
                    exerciseId={module.exerciseId}
                    pending={update.isPending}
                    onSelect={(exerciseId) => update.mutate({ moduleId: module.id, exerciseId })}
                  />
                )}
              </div>
            </div>
            <NumberField
              id="exercise-pass"
              label={t("passMark")}
              placeholder={t("quizDefault")}
              value={draft.exercisePassScore}
              disabled={frozen}
              onChange={(v) => set("exercisePassScore", v)}
            />
            <NumberField
              id="exercise-attempts"
              label={t("attempts")}
              placeholder={t("unlimited")}
              value={draft.exerciseMaxAttempts}
              disabled={frozen}
              onChange={(v) => set("exerciseMaxAttempts", v)}
            />
            <NumberField
              id="reward-tokens"
              label={t("reward")}
              placeholder={t("none")}
              value={draft.rewardTokens}
              disabled={frozen}
              onChange={(v) => set("rewardTokens", v)}
            />
          </div>
        </Card>

        {!frozen && (
          <div className="bg-background/95 border-border sticky bottom-0 z-10 -mx-1 flex items-center justify-end gap-3 border-t px-1 py-3 backdrop-blur">
            {problem && <span className="text-destructive text-xs">{problem}</span>}
            <Button
              type="button"
              variant="ghost"
              disabled={!dirty || update.isPending}
              onClick={() => setConfirming("discard")}
            >
              {t("discard")}
            </Button>
            <Button type="submit" disabled={!dirty || !!problem || update.isPending}>
              {update.isPending ? t("saving") : t("save")}
            </Button>
          </div>
        )}
      </form>

      <ModuleItems courseId={courseId} module={module} frozen={frozen} />
    </div>
  );
};

const Card = ({ title, children }: { title?: string; children: React.ReactNode }) => (
  <section className="border-border bg-card space-y-4 rounded-lg border p-5">
    {title && <h3 className="text-foreground text-sm font-semibold">{title}</h3>}
    {children}
  </section>
);

const NumberField = ({
  id,
  label,
  placeholder,
  value,
  disabled,
  onChange,
}: {
  id: string;
  label: string;
  placeholder: string;
  value: string;
  disabled: boolean;
  onChange: (v: string) => void;
}) => (
  <div className="space-y-1.5">
    <Label htmlFor={id}>{label}</Label>
    <Input
      id={id}
      type="number"
      min={0}
      placeholder={placeholder}
      value={value}
      disabled={disabled}
      onChange={(e) => onChange(e.target.value)}
    />
  </div>
);

/* ----------------------------------- items ---------------------------------- */

const ModuleItems = ({
  courseId,
  module,
  frozen,
}: {
  courseId: string;
  module: CourseTreeModule;
  frozen: boolean;
}) => {
  const t = useTranslations("courseBuilder.module.items");
  const scopedApi = useScopedApi();
  const kindText = useKindText();
  const addLesson = useAddLesson(courseId);
  const removeLesson = useRemoveLesson(courseId);
  const reorderLessons = useReorderLessons(courseId);
  const [open, setOpen] = useState<string | null>(null);
  const [newKind, setNewKind] = useState<LessonKind>("text");
  const [newTitle, setNewTitle] = useState("");
  const [pendingOrder, setPendingOrder] = useState<string[] | null>(null);
  const [deleting, setDeleting] = useState<{ id: string; title: string } | null>(null);
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [importing, setImporting] = useState(false);
  const queryClient = useQueryClient();

  /**
   * One item per picked recording, in the order picked: a video or audio
   * item titled after the file, then the recording put onto it. The binding
   * lands a moment later through the same event an upload uses.
   */
  const addFromLibrary = async (assets: MediaAsset[]) => {
    setImporting(true);
    const api = scopedApi;
    let added = 0;
    try {
      for (const [i, asset] of assets.entries()) {
        const kind: LessonKind = asset.contentType.startsWith("audio/") ? "audio" : "video";
        const lesson = await api.post<{ id: string }>(
          `/learning/catalog/modules/${module.id}/lessons`,
          {
            kind,
            title: asset.fileName.replace(/\.[a-z0-9]+$/i, "").slice(0, 200) || t("untitled"),
            body: "",
            position: lessons.length + i,
            mediaPlatform: "upload",
            mediaDurationSeconds: asset.durationSeconds
              ? Math.round(asset.durationSeconds)
              : undefined,
          },
        );
        await api.post(`/platform/media/${asset.id}/attach`, {
          attachedToKind: "lesson",
          attachedToId: lesson.id,
        });
        added += 1;
      }
      toast.success(t("addedFromLibrary", { count: added }));
      setLibraryOpen(false);
    } catch (error) {
      const reason = error instanceof Error ? error.message : t("libraryFailed");
      toast.error(added > 0 ? t("addedThenStopped", { count: added, reason }) : reason);
    } finally {
      setImporting(false);
      const refresh = () =>
        void queryClient.invalidateQueries({ queryKey: courseTreeKey(courseId) });
      refresh();
      setTimeout(refresh, 2000);
      setTimeout(refresh, 6000);
    }
  };

  const lessons = useMemo(() => {
    if (!pendingOrder) return module.lessons;
    const byId = new Map(module.lessons.map((l) => [l.id, l]));
    const ordered = pendingOrder.flatMap((id) => byId.get(id) ?? []);
    return ordered.length === module.lessons.length ? ordered : module.lessons;
  }, [module.lessons, pendingOrder]);

  const reorder = (ids: string[]) => {
    setPendingOrder(ids);
    reorderLessons.mutate(
      { moduleId: module.id, lessonIdsInOrder: ids },
      { onSettled: () => setPendingOrder(null) },
    );
  };

  const add = (e: React.FormEvent) => {
    e.preventDefault();
    const title = newTitle.trim();
    if (!title) return;
    addLesson.mutate(
      { moduleId: module.id, kind: newKind, title, body: "", position: lessons.length },
      {
        onSuccess: (lesson) => {
          setNewTitle("");
          setOpen(lesson.id);
        },
      },
    );
  };

  return (
    <section className="border-border bg-card rounded-lg border">
      <div className="border-border flex items-center justify-between gap-3 border-b px-5 py-4">
        <div>
          <h3 className="text-foreground text-sm font-semibold">{t("title")}</h3>
          <p className="text-foreground-muted text-xs">{t("hint")}</p>
        </div>
      </div>

      {lessons.length === 0 ? (
        <p className="text-foreground-muted px-5 py-6 text-center text-sm">{t("empty")}</p>
      ) : (
        <SortableList ids={lessons.map((l) => l.id)} onReorder={reorder}>
          {lessons.map((lesson, i) => {
            const { icon: Icon } = kindInfo(lesson.kind);
            const { label } = kindText(lesson.kind);
            const expanded = open === lesson.id;
            return (
              <SortableItem key={lesson.id} id={lesson.id}>
                {(handle) => (
                  <div className="border-border border-b last:border-b-0">
                    <div className="group flex items-center gap-2 px-3 py-2.5">
                      {!frozen && (
                        <button
                          type="button"
                          className="text-foreground-muted hover:text-foreground cursor-grab rounded-sm p-1 active:cursor-grabbing"
                          aria-label={t("reorder", { title: lesson.title })}
                          {...handle}
                        >
                          <GripVertical className="size-4" />
                        </button>
                      )}
                      <span className="text-foreground-muted w-6 text-xs tabular-nums">
                        {i + 1}
                      </span>
                      <span className="bg-muted text-foreground-muted grid size-7 shrink-0 place-items-center rounded-sm">
                        <Icon className="size-4" />
                      </span>
                      <button
                        type="button"
                        className="min-w-0 flex-1 text-left"
                        onClick={() => setOpen(expanded ? null : lesson.id)}
                        aria-expanded={expanded}
                      >
                        <span className="text-foreground block truncate text-sm font-medium">
                          {lesson.title}
                        </span>
                        <span className="text-foreground-muted block text-xs">
                          {label} · {formatDuration(lesson.durationSeconds)}
                          {!lesson.isRequired && ` · ${t("optional")}`}
                          {lesson.isPreview && ` · ${t("preview")}`}
                        </span>
                      </button>
                      {!frozen && (
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          className="opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100"
                          aria-label={t("delete", { title: lesson.title })}
                          onClick={() => setDeleting({ id: lesson.id, title: lesson.title })}
                        >
                          <Trash2 className="size-3.5" />
                        </Button>
                      )}
                      <button
                        type="button"
                        aria-label={expanded ? t("collapse") : t("edit")}
                        onClick={() => setOpen(expanded ? null : lesson.id)}
                        className="text-foreground-muted hover:text-foreground rounded-sm p-1"
                      >
                        <ChevronDown
                          className={cn("size-4 transition-transform", expanded && "rotate-180")}
                        />
                      </button>
                    </div>
                    {expanded && (
                      <div className="bg-muted/20 border-border border-t px-5 py-5">
                        <LessonEditor courseId={courseId} lesson={lesson} frozen={frozen} />
                      </div>
                    )}
                  </div>
                )}
              </SortableItem>
            );
          })}
        </SortableList>
      )}

      {!frozen && (
        <form onSubmit={add} className="border-border space-y-3 border-t px-5 py-4">
          <p className="text-foreground text-sm font-medium">{t("add")}</p>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 xl:grid-cols-7">
            {LESSON_KINDS.map(({ kind, icon: Icon }) => {
              const { label, hint } = kindText(kind);
              return (
                <button
                  key={kind}
                  type="button"
                  onClick={() => setNewKind(kind)}
                  aria-pressed={newKind === kind}
                  className={cn(
                    "border-border hover:bg-muted/50 flex flex-col items-start gap-1 rounded-md border px-3 py-2 text-left transition-colors",
                    newKind === kind && "border-primary bg-primary-soft",
                  )}
                >
                  <Icon className="text-foreground-muted size-4" />
                  <span className="text-foreground text-sm font-medium">{label}</span>
                  <span className="text-foreground-muted text-[0.6875rem] leading-tight">
                    {hint}
                  </span>
                </button>
              );
            })}
          </div>
          <div className="flex gap-2">
            <Input
              className="flex-1"
              placeholder={t("newTitle", { kind: kindText(newKind).label })}
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              aria-label={t("newTitleAria")}
            />
            <Button type="submit" disabled={!newTitle.trim() || addLesson.isPending}>
              <Plus className="size-4" />
              {t("addButton")}
            </Button>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-foreground-muted text-xs">{t("recorded")}</span>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              disabled={importing}
              onClick={() => setLibraryOpen(true)}
            >
              <Library className="size-4" />
              {t("fromLibrary")}
            </Button>
          </div>
          <MediaLibraryPicker
            open={libraryOpen}
            onOpenChange={setLibraryOpen}
            filter="video-or-audio"
            multiple
            title={t("libraryTitle")}
            confirmLabel={t("libraryConfirm")}
            pending={importing}
            onPick={(assets) => void addFromLibrary(assets)}
          />
        </form>
      )}
      <ConfirmDestructive
        open={!!deleting}
        onOpenChange={(o) => !o && setDeleting(null)}
        title={t("deleteTitle", { title: deleting?.title ?? "" })}
        description={t("deleteBody")}
        mode="type"
        phrase={deleting?.title}
        confirmLabel={t("deleteConfirm")}
        pending={removeLesson.isPending}
        onConfirm={() =>
          deleting &&
          removeLesson.mutate({ lessonId: deleting.id }, { onSuccess: () => setDeleting(null) })
        }
      />
    </section>
  );
};
