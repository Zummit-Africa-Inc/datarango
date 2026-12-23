"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { useQueryClient } from "@tanstack/react-query";
import {
  AppWindow,
  Clapperboard,
  ExternalLink,
  FileQuestion,
  FileText,
  Library,
  NotebookPen,
  Presentation,
  RefreshCw,
  Timer,
  Upload,
  Volume2,
  type LucideIcon,
} from "lucide-react";

import {
  Badge,
  Button,
  Input,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Switch,
  Textarea,
  ConfirmDestructive,
  cn,
  EmbedConsent,
} from "@datarango/ui";

import { AttachmentsField } from "./attachments-field";
import { MarkdownEditor } from "./markdown-editor";
import { QuizImport } from "./quiz-import";
import { UploadProgress } from "./upload-progress";
import { usableInCourse, useMyQuizzes, useQuizForAuthoring } from "../hooks/assessment";
import {
  courseTreeKey,
  useUpdateLesson,
  type Lesson,
  type LessonAttachment,
  type LessonFields,
  type LessonKind,
} from "../hooks/catalog";
import {
  MEDIA_TYPES,
  MediaLibraryPicker,
  formatBytes,
  useAttachToLesson,
  useMediaUpload,
} from "@datarango/media";
import {
  PLATFORMS,
  detectPlatform,
  embedUrl,
  formatDuration,
  linkProblem,
  type LinkProblem,
  measureDuration,
  platformInfo,
  type MediaKind,
} from "../lib/media-platforms";

/** Lesson kinds in menu order; names and hints come from useKindText. */
export const LESSON_KINDS: { kind: LessonKind; icon: LucideIcon }[] = [
  { kind: "text", icon: FileText },
  { kind: "video", icon: Clapperboard },
  { kind: "audio", icon: Volume2 },
  { kind: "quiz", icon: FileQuestion },
  { kind: "notebook", icon: NotebookPen },
  { kind: "slides", icon: Presentation },
  { kind: "external", icon: AppWindow },
];

export const kindInfo = (kind: LessonKind) =>
  LESSON_KINDS.find((k) => k.kind === kind) ?? LESSON_KINDS[0]!;

/** A lesson kind's name and hint, in the reader's language. */
export const useKindText = () => {
  const t = useTranslations("courseBuilder.lesson.kinds");
  return (kind: LessonKind) => ({ label: t(`${kind}.label`), hint: t(`${kind}.hint`) });
};

/** A media platform's name and playback note, in the reader's language. */
export const usePlatformText = () => {
  const t = useTranslations("courseBuilder.lesson.platforms");
  return (kind: MediaKind, id: string | null | undefined) => {
    const p = platformInfo(kind, id);
    // Platform ids come from PLATFORMS, which has a label and note for each.
    type Key = Parameters<typeof t>[0];
    return {
      label: t(`${p.id}.label` as Key),
      playback: t(`${kind}.${p.id}` as Key),
    };
  };
};

/** The editable fields, as strings where they're typed. */
interface Draft {
  kind: LessonKind;
  title: string;
  body: string;
  mediaPlatform: string;
  mediaUrl: string;
  mediaDurationSeconds: number | null;
  transcript: string;
  notebookTemplateId: string;
  slidesUrl: string;
  slideCount: string;
  externalUrl: string;
  quizId: string;
  quizQuestionCount: number | null;
  passScore: string;
  isPreview: boolean;
  isRequired: boolean;
  attachments: LessonAttachment[];
}

const draftOf = (lesson: Lesson): Draft => ({
  kind: lesson.kind,
  title: lesson.title,
  // Quiz lessons used to keep the quiz id in the body.
  body: lesson.kind === "quiz" && !lesson.quizId ? "" : lesson.body,
  mediaPlatform: lesson.mediaPlatform ?? "upload",
  mediaUrl: (lesson.kind === "audio" ? lesson.audioUrl : lesson.videoUrl) ?? "",
  mediaDurationSeconds: lesson.mediaDurationSeconds,
  transcript: lesson.transcript ?? "",
  notebookTemplateId: lesson.notebookTemplateId ?? "",
  slidesUrl: lesson.slidesUrl ?? "",
  slideCount: lesson.slideCount ? String(lesson.slideCount) : "",
  externalUrl: lesson.externalUrl ?? "",
  quizId: lesson.quizId ?? (lesson.kind === "quiz" ? lesson.body.trim() : ""),
  quizQuestionCount: lesson.quizQuestionCount,
  passScore: String(lesson.passScore ?? 70),
  isPreview: lesson.isPreview,
  isRequired: lesson.isRequired,
  attachments: lesson.attachments ?? [],
});

/** Only what the kind uses; the server clears the rest. */
const fieldsOf = (d: Draft): LessonFields => {
  const base: LessonFields = {
    kind: d.kind,
    title: d.title.trim(),
    body: d.body,
    isPreview: d.isPreview,
    isRequired: d.isRequired,
    attachments: d.attachments,
  };
  switch (d.kind) {
    case "video":
    case "audio": {
      const linked = d.mediaPlatform !== "upload";
      return {
        ...base,
        mediaPlatform: d.mediaPlatform,
        ...(d.kind === "video"
          ? { videoUrl: linked ? d.mediaUrl.trim() : "" }
          : { audioUrl: linked ? d.mediaUrl.trim() : "" }),
        ...(d.mediaDurationSeconds ? { mediaDurationSeconds: d.mediaDurationSeconds } : {}),
        transcript: d.transcript,
      };
    }
    case "quiz":
      return {
        ...base,
        quizId: d.quizId,
        ...(d.quizQuestionCount ? { quizQuestionCount: d.quizQuestionCount } : {}),
        passScore: Number(d.passScore) || 70,
      };
    case "notebook":
      return { ...base, notebookTemplateId: d.notebookTemplateId.trim() };
    case "slides":
      return {
        ...base,
        slidesUrl: d.slidesUrl.trim(),
        ...(Number(d.slideCount) > 0 ? { slideCount: Number(d.slideCount) } : {}),
      };
    case "external":
      return { ...base, externalUrl: d.externalUrl.trim() };
    default:
      return base;
  }
};

const URL_RE = /^https?:\/\/\S+$/i;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Edits one item of a module. The fields change with the kind, and each kind
 * says how learners will see it. Duration is computed by the server from what
 * the item holds (reading time, media length, question or slide count); the
 * editor measures linked media so that number is real.
 */
export const LessonEditor = ({
  courseId,
  lesson,
  frozen,
}: {
  courseId: string;
  lesson: Lesson;
  frozen: boolean;
}) => {
  const t = useTranslations("courseBuilder.lesson");
  const kindText = useKindText();
  const platformText = usePlatformText();
  const update = useUpdateLesson(courseId);
  const [draft, setDraft] = useState<Draft>(() => draftOf(lesson));
  const [confirmingDiscard, setConfirmingDiscard] = useState(false);

  // A refetch after saving, or another lesson, resets the draft.
  useEffect(() => {
    setDraft(draftOf(lesson));
  }, [lesson.id, lesson.updatedAt, lesson.durationSeconds]);

  const set = <K extends keyof Draft>(key: K, value: Draft[K]) =>
    setDraft((d) => ({ ...d, [key]: value }));

  const original = useMemo(() => JSON.stringify(fieldsOf(draftOf(lesson))), [lesson]);
  const dirty = JSON.stringify(fieldsOf(draft)) !== original;

  const problem = validate(draft);
  const problemText =
    problem &&
    t(`problems.${problem}`, {
      platform:
        draft.kind === "video" || draft.kind === "audio"
          ? platformText(draft.kind, draft.mediaPlatform).label
          : "",
    });

  const save = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (problem || frozen) return;
    update.mutate({ lessonId: lesson.id, ...fieldsOf(draft) });
  };

  const disabled = frozen;

  return (
    <>
      <form onSubmit={save} className="space-y-6">
        <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_14rem]">
          <div className="space-y-1.5">
            <Label htmlFor={`lesson-title-${lesson.id}`}>{t("title")}</Label>
            <Input
              id={`lesson-title-${lesson.id}`}
              value={draft.title}
              disabled={disabled}
              onChange={(e) => set("title", e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor={`lesson-kind-${lesson.id}`}>{t("kind")}</Label>
            <Select
              value={draft.kind}
              disabled={disabled}
              onValueChange={(v) => set("kind", v as LessonKind)}
            >
              <SelectTrigger className="w-full" id={`lesson-kind-${lesson.id}`}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {LESSON_KINDS.map(({ kind, icon: Icon }) => (
                  <SelectItem key={kind} value={kind}>
                    <Icon className="size-4" />
                    {kindText(kind).label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        {draft.kind !== lesson.kind && (
          <p className="bg-warning-soft text-warning rounded-md px-3 py-2 text-xs">
            {t("kindChangeWarning")}
          </p>
        )}

        {draft.kind === "text" && (
          <Section title={t("article")}>
            <MarkdownEditor
              value={draft.body}
              onChange={(v) => set("body", v)}
              editable={!disabled}
              ariaLabel={t("article")}
              minHeight="20rem"
            />
          </Section>
        )}

        {(draft.kind === "video" || draft.kind === "audio") && (
          <MediaFields
            courseId={courseId}
            lesson={lesson}
            kind={draft.kind}
            draft={draft}
            set={set}
            disabled={disabled}
          />
        )}

        {draft.kind === "quiz" && <QuizFields draft={draft} set={set} disabled={disabled} />}

        {draft.kind === "notebook" && (
          <Section title={t("notebook.title")} hint={t("notebook.hint")}>
            <div className="space-y-1.5">
              <Label htmlFor={`nb-${lesson.id}`}>{t("notebook.templateId")}</Label>
              <Input
                id={`nb-${lesson.id}`}
                placeholder="00000000-0000-0000-0000-000000000000"
                value={draft.notebookTemplateId}
                disabled={disabled}
                onChange={(e) => set("notebookTemplateId", e.target.value)}
              />
            </div>
          </Section>
        )}

        {draft.kind === "slides" && (
          <Section title={t("slides.title")} hint={t("slides.hint")}>
            <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_10rem]">
              <div className="space-y-1.5">
                <Label htmlFor={`slides-${lesson.id}`}>{t("slides.deckLink")}</Label>
                <Input
                  id={`slides-${lesson.id}`}
                  placeholder="https://docs.google.com/presentation/…"
                  value={draft.slidesUrl}
                  disabled={disabled}
                  onChange={(e) => set("slidesUrl", e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor={`slide-count-${lesson.id}`}>{t("slides.count")}</Label>
                <Input
                  id={`slide-count-${lesson.id}`}
                  type="number"
                  min={1}
                  value={draft.slideCount}
                  disabled={disabled}
                  onChange={(e) => set("slideCount", e.target.value)}
                />
              </div>
            </div>
          </Section>
        )}

        {draft.kind === "external" && (
          <Section title={t("external.title")} hint={t("external.hint")}>
            <div className="space-y-1.5">
              <Label htmlFor={`ext-${lesson.id}`}>{t("external.link")}</Label>
              <Input
                id={`ext-${lesson.id}`}
                placeholder="https://…"
                value={draft.externalUrl}
                disabled={disabled}
                onChange={(e) => set("externalUrl", e.target.value)}
              />
            </div>
            {URL_RE.test(draft.externalUrl.trim()) && (
              <a
                href={draft.externalUrl.trim()}
                target="_blank"
                rel="noreferrer"
                className="text-primary inline-flex items-center gap-1 text-xs underline-offset-2 hover:underline"
              >
                {t("external.open")} <ExternalLink className="size-3" />
              </a>
            )}
          </Section>
        )}

        {draft.kind !== "text" && (
          <Section
            title={draft.kind === "quiz" ? t("notes.instructions") : t("notes.title")}
            hint={t("notes.hint")}
          >
            <MarkdownEditor
              value={draft.body}
              onChange={(v) => set("body", v)}
              editable={!disabled}
              minHeight="8rem"
              placeholder={t("notes.placeholder")}
              ariaLabel={t("notes.aria")}
            />
          </Section>
        )}

        <Section title={t("attachments.title")} hint={t("attachments.hint")}>
          <AttachmentsField
            value={draft.attachments}
            onChange={(v) => set("attachments", v)}
            disabled={disabled}
          />
        </Section>

        <div className="grid gap-3 sm:grid-cols-2">
          <Toggle
            label={t("required.label")}
            hint={t("required.hint")}
            checked={draft.isRequired}
            disabled={disabled}
            onChange={(v) => set("isRequired", v)}
          />
          <Toggle
            label={t("preview.label")}
            hint={t("preview.hint")}
            checked={draft.isPreview}
            disabled={disabled}
            onChange={(v) => set("isPreview", v)}
          />
        </div>

        <div className="border-border flex flex-wrap items-center gap-3 border-t pt-4">
          <span className="text-foreground-muted inline-flex items-center gap-1.5 text-sm">
            <Timer className="size-4" />
            {t("duration", { duration: formatDuration(lesson.durationSeconds) })}
            <span className="text-foreground-subtle text-xs">{t("durationHint")}</span>
          </span>
          <span className="flex-1" />
          {problemText && <span className="text-destructive text-xs">{problemText}</span>}
          {!frozen && (
            <>
              <Button
                type="button"
                variant="ghost"
                disabled={!dirty || update.isPending}
                onClick={() => setConfirmingDiscard(true)}
              >
                {t("discard")}
              </Button>
              <Button type="submit" disabled={!dirty || !!problem || update.isPending}>
                {update.isPending ? t("saving") : t("save")}
              </Button>
            </>
          )}
        </div>
      </form>
      {/* Outside the form: a dialog's events bubble through the React tree. */}
      <ConfirmDestructive
        open={confirmingDiscard}
        onOpenChange={setConfirmingDiscard}
        title={t("discardTitle")}
        description={t("discardBody")}
        confirmLabel={t("holdToDiscard")}
        onConfirm={() => {
          setConfirmingDiscard(false);
          setDraft(draftOf(lesson));
        }}
      />
    </>
  );
};

/** What's wrong with the draft, as a key under courseBuilder.lesson.problems. */
type Problem = "title" | "deckUrl" | "externalUrl" | "templateId" | "passMark" | LinkProblem;

const validate = (d: Draft): Problem | null => {
  if (!d.title.trim()) return "title";
  if ((d.kind === "video" || d.kind === "audio") && d.mediaPlatform !== "upload") {
    return linkProblem(d.kind, d.mediaPlatform, d.mediaUrl);
  }
  if (d.kind === "slides" && d.slidesUrl.trim() && !URL_RE.test(d.slidesUrl.trim())) {
    return "deckUrl";
  }
  if (d.kind === "external" && d.externalUrl.trim() && !URL_RE.test(d.externalUrl.trim())) {
    return "externalUrl";
  }
  if (
    d.kind === "notebook" &&
    d.notebookTemplateId.trim() &&
    !UUID_RE.test(d.notebookTemplateId.trim())
  ) {
    return "templateId";
  }
  if (d.kind === "quiz") {
    const pass = Number(d.passScore);
    if (!Number.isInteger(pass) || pass < 1 || pass > 100) return "passMark";
  }
  return null;
};

/* ---------------------------------- pieces ---------------------------------- */

export const Section = ({
  title,
  hint,
  children,
}: {
  title: string;
  hint?: string;
  children: React.ReactNode;
}) => (
  <section className="space-y-3">
    <div>
      <h3 className="text-foreground text-sm font-semibold">{title}</h3>
      {hint && <p className="text-foreground-muted mt-0.5 text-xs">{hint}</p>}
    </div>
    {children}
  </section>
);

export const Toggle = ({
  label,
  hint,
  checked,
  disabled,
  onChange,
}: {
  label: string;
  hint: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (value: boolean) => void;
}) => (
  <label className="border-border flex cursor-pointer items-start justify-between gap-3 rounded-md border px-3 py-2.5">
    <span>
      <span className="text-foreground block text-sm font-medium">{label}</span>
      <span className="text-foreground-muted block text-xs">{hint}</span>
    </span>
    <Switch checked={checked} disabled={disabled} onCheckedChange={onChange} />
  </label>
);

type Setter = <K extends keyof Draft>(key: K, value: Draft[K]) => void;

/* ----------------------------------- media ---------------------------------- */

const MediaFields = ({
  courseId,
  lesson,
  kind,
  draft,
  set,
  disabled,
}: {
  courseId: string;
  lesson: Lesson;
  kind: MediaKind;
  draft: Draft;
  set: Setter;
  disabled: boolean;
}) => {
  const t = useTranslations("courseBuilder.lesson.media");
  const tp = useTranslations("courseBuilder.lesson.problems");
  const info = platformInfo(kind, draft.mediaPlatform);
  const platformText = usePlatformText();
  const text = platformText(kind, draft.mediaPlatform);
  const upload = draft.mediaPlatform === "upload";
  const problem = linkProblem(kind, draft.mediaPlatform, draft.mediaUrl);
  const embed = !upload && !problem ? embedUrl(draft.mediaPlatform, draft.mediaUrl) : null;
  const [measuring, setMeasuring] = useState(false);
  const [unmeasurable, setUnmeasurable] = useState(false);
  const lastMeasured = useRef<string>("");

  const measure = async (platform: string, url: string) => {
    if (!url.trim() || linkProblem(kind, platform, url)) return;
    lastMeasured.current = `${platform}|${url}`;
    setMeasuring(true);
    setUnmeasurable(false);
    const seconds = await measureDuration(kind, platform, url);
    setMeasuring(false);
    if (lastMeasured.current !== `${platform}|${url}`) return;
    if (seconds) set("mediaDurationSeconds", seconds);
    else setUnmeasurable(true);
  };

  // Measure a link once it settles.
  useEffect(() => {
    if (upload || !draft.mediaUrl.trim() || problem) return;
    const key = `${draft.mediaPlatform}|${draft.mediaUrl}`;
    if (key === lastMeasured.current) return;
    if (
      draft.mediaUrl === ((kind === "audio" ? lesson.audioUrl : lesson.videoUrl) ?? "") &&
      draft.mediaDurationSeconds
    ) {
      lastMeasured.current = key;
      return;
    }
    const timer = setTimeout(() => void measure(draft.mediaPlatform, draft.mediaUrl), 600);
    return () => clearTimeout(timer);
  }, [draft.mediaPlatform, draft.mediaUrl, upload, problem]);

  const onUrl = (value: string) => {
    set("mediaUrl", value);
    // Pasting a recognizable link picks its platform.
    const detected = detectPlatform(kind, value);
    if (detected && detected !== draft.mediaPlatform && detected !== "direct") {
      set("mediaPlatform", detected);
    }
  };

  return (
    <Section title={kind === "video" ? t("video") : t("audio")} hint={t("hint")}>
      <div className="grid gap-2 sm:grid-cols-3">
        {PLATFORMS[kind].map((p) => (
          <button
            key={p.id}
            type="button"
            disabled={disabled}
            onClick={() => {
              set("mediaPlatform", p.id);
              setUnmeasurable(false);
            }}
            aria-pressed={draft.mediaPlatform === p.id}
            className={cn(
              "border-border hover:bg-muted/50 rounded-md border px-3 py-2 text-left text-sm transition-colors disabled:opacity-60",
              draft.mediaPlatform === p.id && "border-primary bg-primary-soft",
            )}
          >
            <span className="text-foreground font-medium">{platformText(kind, p.id).label}</span>
          </button>
        ))}
      </div>
      <p className="text-foreground-muted text-xs">{text.playback}</p>

      {upload ? (
        <MediaUpload
          courseId={courseId}
          lesson={lesson}
          kind={kind}
          disabled={disabled}
          onMeasured={(seconds) => set("mediaDurationSeconds", seconds)}
        />
      ) : (
        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor={`media-url-${lesson.id}`}>{t("link", { platform: text.label })}</Label>
            <Input
              id={`media-url-${lesson.id}`}
              placeholder={info.example ?? "https://…"}
              value={draft.mediaUrl}
              disabled={disabled}
              onChange={(e) => onUrl(e.target.value)}
              aria-invalid={!!problem}
            />
            {problem && (
              <p className="text-destructive text-xs">{tp(problem, { platform: text.label })}</p>
            )}
          </div>

          {embed && (
            <div
              className={cn(
                "border-border overflow-hidden rounded-md border bg-black",
                kind === "video" ? "aspect-video" : "h-40",
              )}
            >
              <EmbedConsent className="size-full rounded-none" provider={text.label}>
                <iframe
                  src={embed}
                  title={t("preview")}
                  className="size-full"
                  allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
                  allowFullScreen
                />
              </EmbedConsent>
            </div>
          )}
          {!embed &&
            draft.mediaPlatform === "direct" &&
            !problem &&
            draft.mediaUrl.trim() &&
            (kind === "video" ? (
              <video
                src={draft.mediaUrl.trim()}
                controls
                preload="metadata"
                className="border-border aspect-video w-full rounded-md border bg-black"
              />
            ) : (
              <audio src={draft.mediaUrl.trim()} controls preload="metadata" className="w-full" />
            ))}

          <div className="flex flex-wrap items-center gap-3 text-sm">
            <span className="text-foreground-muted inline-flex items-center gap-1.5">
              <Timer className="size-4" />
              {t("length")}{" "}
              <span className="text-foreground font-medium">
                {measuring ? t("measuring") : formatDuration(draft.mediaDurationSeconds)}
              </span>
            </span>
            {!disabled && draft.mediaUrl.trim() && !problem && (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                disabled={measuring}
                onClick={() => void measure(draft.mediaPlatform, draft.mediaUrl)}
              >
                <RefreshCw className="size-3.5" />
                {t("measureAgain")}
              </Button>
            )}
          </div>
          {unmeasurable && (
            <div className="flex flex-wrap items-end gap-2">
              <p className="text-foreground-muted w-full text-xs">
                {t("unmeasurable", { platform: text.label })}
              </p>
              <MinutesInput
                seconds={draft.mediaDurationSeconds}
                disabled={disabled}
                onChange={(s) => set("mediaDurationSeconds", s)}
              />
            </div>
          )}
        </div>
      )}

      <div className="space-y-1.5">
        <Label htmlFor={`transcript-${lesson.id}`}>{t("transcript")}</Label>
        <Textarea
          id={`transcript-${lesson.id}`}
          rows={5}
          placeholder={t("transcriptPlaceholder")}
          value={draft.transcript}
          disabled={disabled}
          onChange={(e) => set("transcript", e.target.value)}
        />
      </div>
    </Section>
  );
};

const MinutesInput = ({
  seconds,
  disabled,
  onChange,
}: {
  seconds: number | null;
  disabled: boolean;
  onChange: (seconds: number | null) => void;
}) => {
  const t = useTranslations("courseBuilder.lesson.media");
  const id = useId();
  return (
    <div className="w-36 space-y-1.5">
      <Label htmlFor={id}>{t("minutes")}</Label>
      <Input
        id={id}
        type="number"
        min={1}
        step={1}
        disabled={disabled}
        value={seconds ? String(Math.round(seconds / 60)) : ""}
        onChange={(e) => {
          const m = Number(e.target.value);
          onChange(m > 0 ? Math.round(m * 60) : null);
        }}
      />
    </div>
  );
};

/** Uploads straight onto the lesson; the length is read from the file first. */
const MediaUpload = ({
  courseId,
  lesson,
  kind,
  disabled,
  onMeasured,
}: {
  courseId: string;
  lesson: Lesson;
  kind: MediaKind;
  disabled: boolean;
  onMeasured: (seconds: number) => void;
}) => {
  const t = useTranslations("courseBuilder.lesson.upload");
  const input = useRef<HTMLInputElement>(null);
  const upload = useMediaUpload();
  const attach = useAttachToLesson();
  const queryClient = useQueryClient();
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [linking, setLinking] = useState(false);
  const attached = !!lesson.muxPlaybackId;
  const types = MEDIA_TYPES.filter((type) =>
    type.contentType.startsWith(kind === "audio" ? "audio/" : "video/"),
  );
  const accept = types.map((type) => type.contentType);
  const largest = Math.max(...types.map((type) => type.maxBytes));

  // The library item binds to the lesson through the same event a fresh
  // upload does, a moment after the attach returns; refresh until it shows.
  const refreshUntilBound = () => {
    setLinking(true);
    [1500, 4000, 9000].forEach((ms, i, all) =>
      setTimeout(() => {
        void queryClient.invalidateQueries({ queryKey: courseTreeKey(courseId) });
        if (i === all.length - 1) setLinking(false);
      }, ms),
    );
  };

  const pick = async (file: File) => {
    const local = URL.createObjectURL(file);
    const seconds = await measureDuration(kind, "direct", local).finally(() =>
      URL.revokeObjectURL(local),
    );
    if (seconds) onMeasured(seconds);
    const asset = await upload.start("video", file, { kind: "lesson", id: lesson.id });
    if (asset) void queryClient.invalidateQueries({ queryKey: courseTreeKey(courseId) });
  };

  const busy =
    upload.phase === "requesting" || upload.phase === "sending" || upload.phase === "completing";

  return (
    <div className="border-border space-y-3 rounded-md border border-dashed p-4">
      <div className="flex flex-wrap items-center gap-3">
        {linking && !attached ? (
          <Badge tone="warning" appearance="soft">
            {t("linking")}
          </Badge>
        ) : attached ? (
          <Badge tone="success" appearance="soft">
            {kind === "audio" ? t("audioReady") : t("videoReady")}
          </Badge>
        ) : upload.phase === "settled" ? (
          <Badge tone="warning" appearance="soft">
            {t("processing")}
          </Badge>
        ) : (
          <Badge tone="neutral" appearance="soft">
            {t("nothing")}
          </Badge>
        )}
        <span className="flex-1" />
        <Button
          type="button"
          size="sm"
          variant="ghost"
          disabled={disabled || busy || attach.isPending}
          onClick={() => setLibraryOpen(true)}
        >
          <Library className="size-4" />
          {t("fromLibrary")}
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={disabled || busy}
          onClick={() => input.current?.click()}
        >
          <Upload className="size-4" />
          {attached ? t("replace") : t("choose")}
        </Button>
        <input
          ref={input}
          type="file"
          accept={accept.join(",")}
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void pick(file);
            e.target.value = "";
          }}
        />
      </div>
      {busy && <UploadProgress fraction={upload.progress} onCancel={upload.cancel} />}
      {upload.error && <p className="text-destructive text-xs">{upload.error}</p>}
      <p className="text-foreground-muted text-xs">
        {kind === "audio" ? t("audioLimits") : t("videoLimits", { size: formatBytes(largest) })}{" "}
        {t("saveAfter")}
      </p>
      <MediaLibraryPicker
        open={libraryOpen}
        onOpenChange={setLibraryOpen}
        filter={kind === "audio" ? "audio" : "video"}
        title={kind === "audio" ? t("pickAudio") : t("pickVideo")}
        pending={attach.isPending}
        onPick={([asset]) => {
          if (!asset) return;
          attach.mutate(
            { assetId: asset.id, attachedToKind: "lesson", attachedToId: lesson.id },
            {
              onSuccess: () => {
                if (asset.durationSeconds) onMeasured(Math.round(asset.durationSeconds));
                setLibraryOpen(false);
                refreshUntilBound();
              },
            },
          );
        }}
      />
    </div>
  );
};

/* ----------------------------------- quiz ----------------------------------- */

const QuizFields = ({ draft, set, disabled }: { draft: Draft; set: Setter; disabled: boolean }) => {
  const t = useTranslations("courseBuilder.lesson.quiz");
  const quizSelectId = useId();
  const { data } = useMyQuizzes({ pageSize: 100 });
  // Published, and allowed inside a course: a library-only quiz is not offered.
  const published = (data?.quizzes ?? []).filter(
    (q) => q.status === "published" && usableInCourse(q),
  );
  const { data: chosen } = useQuizForAuthoring(draft.quizId);

  // Keep the question count in step with the chosen quiz.
  useEffect(() => {
    if (chosen && chosen.questions.length !== draft.quizQuestionCount) {
      set("quizQuestionCount", chosen.questions.length);
    }
  }, [chosen?.quizId, chosen?.questions.length]);

  return (
    <Section title={t("title")} hint={t("hint")}>
      <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_10rem]">
        <div className="space-y-1.5">
          <Label htmlFor={quizSelectId}>{t("title")}</Label>
          <Select
            value={draft.quizId || undefined}
            disabled={disabled}
            onValueChange={(v) => {
              set("quizId", v);
              set("quizQuestionCount", null);
            }}
          >
            <SelectTrigger className="w-full" id={quizSelectId}>
              <SelectValue placeholder={published.length ? t("choose") : t("none")} />
            </SelectTrigger>
            <SelectContent>
              {published.map((q) => (
                <SelectItem key={q.id} value={q.id}>
                  {q.title}
                </SelectItem>
              ))}
              {draft.quizId && !published.some((q) => q.id === draft.quizId) && (
                <SelectItem value={draft.quizId}>{chosen?.title ?? t("imported")}</SelectItem>
              )}
            </SelectContent>
          </Select>
          {draft.quizId && (
            <p className="text-foreground-muted text-xs">
              {(draft.quizQuestionCount ?? chosen?.questions.length) == null
                ? "…"
                : t("questions", {
                    count: draft.quizQuestionCount ?? chosen?.questions.length ?? 0,
                  })}
            </p>
          )}
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="quiz-pass">{t("passMark")}</Label>
          <Input
            id="quiz-pass"
            type="number"
            min={1}
            max={100}
            value={draft.passScore}
            disabled={disabled}
            onChange={(e) => set("passScore", e.target.value)}
          />
        </div>
      </div>
      <QuizImport
        title={draft.title}
        passScore={Number(draft.passScore) || 70}
        disabled={disabled}
        onImported={({ quizId, questionCount }) => {
          set("quizId", quizId);
          set("quizQuestionCount", questionCount);
        }}
      />
    </Section>
  );
};
