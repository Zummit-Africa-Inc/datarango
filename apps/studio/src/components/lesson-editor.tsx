"use client";

import { useEffect, useMemo, useRef, useState } from "react";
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
  cn,
} from "@datarango/ui";

import { AttachmentsField } from "@/components/attachments-field";
import { MarkdownEditor } from "@/components/markdown-editor";
import { QuizImport } from "@/components/quiz-import";
import { UploadProgress } from "@/components/upload-progress";
import { useMyQuizzes, useQuizForAuthoring } from "@/hooks/assessment";
import {
  courseTreeKey,
  useUpdateLesson,
  type Lesson,
  type LessonAttachment,
  type LessonFields,
  type LessonKind,
} from "@/hooks/catalog";
import { MEDIA_TYPES, formatBytes, useAttachToLesson, useMediaUpload } from "@/hooks/media";
import { MediaLibraryPicker } from "@/components/media-library-picker";
import {
  PLATFORMS,
  detectPlatform,
  embedUrl,
  formatDuration,
  linkProblem,
  measureDuration,
  platformInfo,
  type MediaKind,
} from "@/lib/media-platforms";

export const LESSON_KINDS: { kind: LessonKind; label: string; icon: LucideIcon; hint: string }[] = [
  { kind: "text", label: "Article", icon: FileText, hint: "Formatted reading" },
  { kind: "video", label: "Video", icon: Clapperboard, hint: "Upload or link" },
  { kind: "audio", label: "Audio", icon: Volume2, hint: "Upload or link" },
  { kind: "quiz", label: "Quiz", icon: FileQuestion, hint: "Pick or upload" },
  { kind: "notebook", label: "Notebook", icon: NotebookPen, hint: "Hands-on code" },
  { kind: "slides", label: "Slides", icon: Presentation, hint: "A deck to page through" },
  { kind: "external", label: "External", icon: AppWindow, hint: "A page elsewhere" },
];

export const kindInfo = (kind: LessonKind) =>
  LESSON_KINDS.find((k) => k.kind === kind) ?? LESSON_KINDS[0]!;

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
  const update = useUpdateLesson(courseId);
  const [draft, setDraft] = useState<Draft>(() => draftOf(lesson));

  // A refetch after saving, or another lesson, resets the draft.
  useEffect(() => {
    setDraft(draftOf(lesson));
  }, [lesson.id, lesson.updatedAt, lesson.durationSeconds]);

  const set = <K extends keyof Draft>(key: K, value: Draft[K]) =>
    setDraft((d) => ({ ...d, [key]: value }));

  const original = useMemo(() => JSON.stringify(fieldsOf(draftOf(lesson))), [lesson]);
  const dirty = JSON.stringify(fieldsOf(draft)) !== original;

  const problem = validate(draft);

  const save = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (problem || frozen) return;
    update.mutate({ lessonId: lesson.id, ...fieldsOf(draft) });
  };

  const disabled = frozen;

  return (
    <form onSubmit={save} className="space-y-6">
      <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_14rem]">
        <div className="space-y-1.5">
          <Label htmlFor={`lesson-title-${lesson.id}`}>Title</Label>
          <Input
            id={`lesson-title-${lesson.id}`}
            value={draft.title}
            disabled={disabled}
            onChange={(e) => set("title", e.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <Label>Kind</Label>
          <Select
            value={draft.kind}
            disabled={disabled}
            onValueChange={(v) => set("kind", v as LessonKind)}
          >
            <SelectTrigger className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {LESSON_KINDS.map(({ kind, label, icon: Icon }) => (
                <SelectItem key={kind} value={kind}>
                  <Icon className="size-4" />
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {draft.kind !== lesson.kind && (
        <p className="bg-warning-soft text-warning rounded-md px-3 py-2 text-xs">
          Changing the kind clears what only the old kind used when you save.
        </p>
      )}

      {draft.kind === "text" && (
        <Section title="Article">
          <MarkdownEditor
            value={draft.body}
            onChange={(v) => set("body", v)}
            editable={!disabled}
            ariaLabel="Article"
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
        <Section
          title="Notebook"
          hint="Learners open a copy of the template in the notebook workspace and work through it there."
        >
          <div className="space-y-1.5">
            <Label htmlFor={`nb-${lesson.id}`}>Template ID</Label>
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
        <Section
          title="Slides"
          hint="Learners page through the deck in the lesson. Google Slides, Canva and PDF links work."
        >
          <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_10rem]">
            <div className="space-y-1.5">
              <Label htmlFor={`slides-${lesson.id}`}>Deck link</Label>
              <Input
                id={`slides-${lesson.id}`}
                placeholder="https://docs.google.com/presentation/…"
                value={draft.slidesUrl}
                disabled={disabled}
                onChange={(e) => set("slidesUrl", e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor={`slide-count-${lesson.id}`}>Number of slides</Label>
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
        <Section
          title="External page"
          hint="Opens in a new tab. Learners mark it done themselves when they come back."
        >
          <div className="space-y-1.5">
            <Label htmlFor={`ext-${lesson.id}`}>Link</Label>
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
              Open link <ExternalLink className="size-3" />
            </a>
          )}
        </Section>
      )}

      {draft.kind !== "text" && (
        <Section
          title={draft.kind === "quiz" ? "Instructions" : "Notes for learners"}
          hint="Optional. Shown with the item."
        >
          <MarkdownEditor
            value={draft.body}
            onChange={(v) => set("body", v)}
            editable={!disabled}
            minHeight="8rem"
            placeholder="Add notes…"
            ariaLabel="Notes"
          />
        </Section>
      )}

      <Section title="Attachments" hint="Handouts, datasets or links that go with this item.">
        <AttachmentsField
          value={draft.attachments}
          onChange={(v) => set("attachments", v)}
          disabled={disabled}
        />
      </Section>

      <div className="grid gap-3 sm:grid-cols-2">
        <Toggle
          label="Required"
          hint="Counts toward finishing the module."
          checked={draft.isRequired}
          disabled={disabled}
          onChange={(v) => set("isRequired", v)}
        />
        <Toggle
          label="Free preview"
          hint="Anyone can open it from the course page."
          checked={draft.isPreview}
          disabled={disabled}
          onChange={(v) => set("isPreview", v)}
        />
      </div>

      <div className="border-border flex flex-wrap items-center gap-3 border-t pt-4">
        <span className="text-foreground-muted inline-flex items-center gap-1.5 text-sm">
          <Timer className="size-4" />
          About {formatDuration(lesson.durationSeconds)}
          <span className="text-foreground-subtle text-xs">(computed when saved)</span>
        </span>
        <span className="flex-1" />
        {problem && <span className="text-destructive text-xs">{problem}</span>}
        {!frozen && (
          <>
            <Button
              type="button"
              variant="ghost"
              disabled={!dirty || update.isPending}
              onClick={() => setDraft(draftOf(lesson))}
            >
              Discard
            </Button>
            <Button type="submit" disabled={!dirty || !!problem || update.isPending}>
              {update.isPending ? "Saving…" : "Save item"}
            </Button>
          </>
        )}
      </div>
    </form>
  );
};

const validate = (d: Draft): string | null => {
  if (!d.title.trim()) return "Give the item a title.";
  if ((d.kind === "video" || d.kind === "audio") && d.mediaPlatform !== "upload") {
    return linkProblem(d.kind, d.mediaPlatform, d.mediaUrl);
  }
  if (d.kind === "slides" && d.slidesUrl.trim() && !URL_RE.test(d.slidesUrl.trim())) {
    return "The deck link needs to start with https://";
  }
  if (d.kind === "external" && d.externalUrl.trim() && !URL_RE.test(d.externalUrl.trim())) {
    return "The link needs to start with https://";
  }
  if (
    d.kind === "notebook" &&
    d.notebookTemplateId.trim() &&
    !UUID_RE.test(d.notebookTemplateId.trim())
  ) {
    return "That isn't a template ID.";
  }
  if (d.kind === "quiz") {
    const pass = Number(d.passScore);
    if (!Number.isInteger(pass) || pass < 1 || pass > 100) return "Pass mark is 1 to 100%.";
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
  const info = platformInfo(kind, draft.mediaPlatform);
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
    const t = setTimeout(() => void measure(draft.mediaPlatform, draft.mediaUrl), 600);
    return () => clearTimeout(t);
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
    <Section
      title={kind === "video" ? "Video" : "Audio"}
      hint="Where it lives decides how learners see it."
    >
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
            <span className="text-foreground font-medium">{p.label}</span>
          </button>
        ))}
      </div>
      <p className="text-foreground-muted text-xs">{info.playback}</p>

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
            <Label htmlFor={`media-url-${lesson.id}`}>{info.label} link</Label>
            <Input
              id={`media-url-${lesson.id}`}
              placeholder={info.example ?? "https://…"}
              value={draft.mediaUrl}
              disabled={disabled}
              onChange={(e) => onUrl(e.target.value)}
              aria-invalid={!!problem}
            />
            {problem && <p className="text-destructive text-xs">{problem}</p>}
          </div>

          {embed && (
            <div
              className={cn(
                "border-border overflow-hidden rounded-md border bg-black",
                kind === "video" ? "aspect-video" : "h-40",
              )}
            >
              <iframe
                src={embed}
                title="Preview"
                className="size-full"
                allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
                allowFullScreen
              />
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
              Length:{" "}
              <span className="text-foreground font-medium">
                {measuring ? "measuring…" : formatDuration(draft.mediaDurationSeconds)}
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
                Measure again
              </Button>
            )}
          </div>
          {unmeasurable && (
            <div className="flex flex-wrap items-end gap-2">
              <p className="text-foreground-muted w-full text-xs">
                {info.label} doesn&apos;t tell us the length. Enter it so the course duration is
                right.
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
        <Label htmlFor={`transcript-${lesson.id}`}>Transcript</Label>
        <Textarea
          id={`transcript-${lesson.id}`}
          rows={5}
          placeholder="Paste the transcript. Learners can read along, and it makes the lesson searchable."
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
}) => (
  <div className="w-36 space-y-1.5">
    <Label>Minutes</Label>
    <Input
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
  const input = useRef<HTMLInputElement>(null);
  const upload = useMediaUpload();
  const attach = useAttachToLesson();
  const queryClient = useQueryClient();
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [linking, setLinking] = useState(false);
  const attached = !!lesson.muxPlaybackId;
  const types = MEDIA_TYPES.filter((t) =>
    t.contentType.startsWith(kind === "audio" ? "audio/" : "video/"),
  );
  const accept = types.map((t) => t.contentType);
  const largest = Math.max(...types.map((t) => t.maxBytes));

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
            Linking from your library…
          </Badge>
        ) : attached ? (
          <Badge tone="success" appearance="soft">
            {kind === "audio" ? "Audio" : "Video"} ready
          </Badge>
        ) : upload.phase === "settled" ? (
          <Badge tone="warning" appearance="soft">
            Processing, ready in a few minutes
          </Badge>
        ) : (
          <Badge tone="neutral" appearance="soft">
            Nothing uploaded yet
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
          From library
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={disabled || busy}
          onClick={() => input.current?.click()}
        >
          <Upload className="size-4" />
          {attached ? "Replace file" : "Choose file"}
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
        {kind === "audio"
          ? "MP3, M4A, AAC or OGG up to 500 MB; WAV up to 1 GB."
          : `MP4, MOV, WebM or MKV, up to ${formatBytes(largest)}.`}{" "}
        Save the item after choosing so its length is recorded.
      </p>
      <MediaLibraryPicker
        open={libraryOpen}
        onOpenChange={setLibraryOpen}
        filter={kind === "audio" ? "audio" : "video"}
        title={kind === "audio" ? "Choose audio" : "Choose a video"}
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
  const { data } = useMyQuizzes({ pageSize: 100 });
  const published = (data?.quizzes ?? []).filter((q) => q.status === "published");
  const { data: chosen } = useQuizForAuthoring(draft.quizId);

  // Keep the question count in step with the chosen quiz.
  useEffect(() => {
    if (chosen && chosen.questions.length !== draft.quizQuestionCount) {
      set("quizQuestionCount", chosen.questions.length);
    }
  }, [chosen?.quizId, chosen?.questions.length]);

  return (
    <Section
      title="Quiz"
      hint="Pick one of your published quizzes, or build one from a spreadsheet."
    >
      <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_10rem]">
        <div className="space-y-1.5">
          <Label>Quiz</Label>
          <Select
            value={draft.quizId || undefined}
            disabled={disabled}
            onValueChange={(v) => {
              set("quizId", v);
              set("quizQuestionCount", null);
            }}
          >
            <SelectTrigger className="w-full">
              <SelectValue
                placeholder={published.length ? "Choose a quiz" : "No published quizzes yet"}
              />
            </SelectTrigger>
            <SelectContent>
              {published.map((q) => (
                <SelectItem key={q.id} value={q.id}>
                  {q.title}
                </SelectItem>
              ))}
              {draft.quizId && !published.some((q) => q.id === draft.quizId) && (
                <SelectItem value={draft.quizId}>{chosen?.title ?? "Imported quiz"}</SelectItem>
              )}
            </SelectContent>
          </Select>
          {draft.quizId && (
            <p className="text-foreground-muted text-xs">
              {draft.quizQuestionCount ?? chosen?.questions.length ?? "…"} questions
            </p>
          )}
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="quiz-pass">Pass mark (%)</Label>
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
