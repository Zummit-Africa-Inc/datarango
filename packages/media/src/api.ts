"use client";

import { useCallback, useRef, useState } from "react";
import { useTranslations } from "next-intl";

import { ApiError, getApi, useApi, type ApiClient } from "@datarango/api";

/**
 * The media library's wire shapes and calls (gateway `/platform/media`,
 * `dr.platform.rpc.media.*`). Shared by studio, console and admin: each
 * person has one library, owner-scoped on the server, so every query is
 * `orgScoped: false` — switching org must not fragment a cache that can't
 * vary by org.
 *
 * Enums arrive as camelCase names, not ordinals.
 */

export type MediaKind = "image" | "video" | "file";

/**
 * `uploaded` and `ready` differ only for video: the bytes have arrived but
 * nothing can play them until the transcode finishes. Images and files go
 * straight to `ready`.
 */
export type MediaStatus = "pending" | "uploaded" | "processing" | "ready" | "failed";

export interface MediaAsset {
  id: string;
  kind: MediaKind;
  status: MediaStatus;
  /** The uploaded file's own name. */
  fileName: string;
  /** What the library shows: the display name, or the file name. */
  name: string;
  displayName: string | null;
  /** The one folder it sits in, or null. */
  folder: string | null;
  /** Published for use as a cover, avatar or logo: anyone with its public link can see it. */
  isPublic: boolean;
  contentType: string;
  sizeBytes: number | null;
  /** Null until the transcode finishes. Video only. */
  muxPlaybackId: string | null;
  durationSeconds: number | null;
  /** An opaque (kind, id) pair; "lesson" is the kind learning recognizes. */
  attachedToKind: string | null;
  attachedToId: string | null;
  /** Why a `failed` asset failed. */
  error: string | null;
  createdAt: string;
  readyAt: string | null;
}

export interface MediaLibraryPage {
  items: MediaAsset[];
  total: number;
  page: number;
  pageSize: number;
}

export interface MediaFolder {
  name: string;
  count: number;
}

/**
 * An issued ticket. `uploadUrl` is a different origin from the gateway (the
 * object store, or Mux for video) and is a signature valid for minutes.
 * Simulated video uploads have no URL and send no bytes.
 */
export interface UploadTicket {
  assetId: string;
  uploadUrl: string | null;
  method: string;
  /** Must be sent back verbatim on the PUT — see `putToTicket`. */
  contentType: string;
  expiresAt: string;
  simulated: boolean;
}

export interface CreateUploadInput {
  kind: MediaKind;
  fileName: string;
  contentType: string;
  sizeBytes: number;
  displayName?: string;
  folder?: string;
  /** "lesson" + the lesson id has learning bind the playback id when it is ready. */
  attachedToKind?: string;
  attachedToId?: string;
}

export interface UploadAttachment {
  /** "lesson" is the kind learning's MediaReadyConsumer recognizes. */
  kind: string;
  id: string;
}

export const MEDIA_KEY = ["platform-media"];

/* ------------------------------- type limits ------------------------------- */

const MB = 1024 * 1024;
const GB = 1024 * MB;

export interface MediaTypeLimit {
  kind: MediaKind;
  contentType: string;
  maxBytes: number;
  /** The format's name: a proper noun, not translated. */
  label: string;
  extensions: string;
}

/**
 * A mirror of the server's `MediaLimits.Types`, to fail fast in the picker and
 * show the caps up front. The server re-checks everything. SVG is absent on
 * purpose: it can carry script, and the store echoes its type on download.
 * Audio sits under `video` because that kind means "the provider transcodes it".
 */
export const MEDIA_TYPES: MediaTypeLimit[] = [
  {
    kind: "image",
    contentType: "image/jpeg",
    maxBytes: 10 * MB,
    label: "JPEG",
    extensions: ".jpg, .jpeg",
  },
  { kind: "image", contentType: "image/png", maxBytes: 10 * MB, label: "PNG", extensions: ".png" },
  {
    kind: "image",
    contentType: "image/webp",
    maxBytes: 10 * MB,
    label: "WebP",
    extensions: ".webp",
  },
  {
    kind: "image",
    contentType: "image/avif",
    maxBytes: 10 * MB,
    label: "AVIF",
    extensions: ".avif",
  },
  { kind: "image", contentType: "image/gif", maxBytes: 15 * MB, label: "GIF", extensions: ".gif" },
  { kind: "video", contentType: "video/mp4", maxBytes: 5 * GB, label: "MP4", extensions: ".mp4" },
  {
    kind: "video",
    contentType: "video/quicktime",
    maxBytes: 5 * GB,
    label: "QuickTime",
    extensions: ".mov",
  },
  {
    kind: "video",
    contentType: "video/webm",
    maxBytes: 5 * GB,
    label: "WebM",
    extensions: ".webm",
  },
  {
    kind: "video",
    contentType: "video/x-matroska",
    maxBytes: 5 * GB,
    label: "MKV",
    extensions: ".mkv",
  },
  {
    kind: "video",
    contentType: "audio/mpeg",
    maxBytes: 500 * MB,
    label: "MP3",
    extensions: ".mp3",
  },
  { kind: "video", contentType: "audio/mp4", maxBytes: 500 * MB, label: "M4A", extensions: ".m4a" },
  { kind: "video", contentType: "audio/aac", maxBytes: 500 * MB, label: "AAC", extensions: ".aac" },
  { kind: "video", contentType: "audio/ogg", maxBytes: 500 * MB, label: "Ogg", extensions: ".ogg" },
  { kind: "video", contentType: "audio/wav", maxBytes: 1 * GB, label: "WAV", extensions: ".wav" },
  {
    kind: "file",
    contentType: "application/pdf",
    maxBytes: 50 * MB,
    label: "PDF",
    extensions: ".pdf",
  },
  { kind: "file", contentType: "text/csv", maxBytes: 200 * MB, label: "CSV", extensions: ".csv" },
  {
    kind: "file",
    contentType: "application/zip",
    maxBytes: 200 * MB,
    label: "ZIP",
    extensions: ".zip",
  },
  { kind: "file", contentType: "text/plain", maxBytes: 10 * MB, label: "TXT", extensions: ".txt" },
  {
    kind: "file",
    contentType: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    maxBytes: 100 * MB,
    label: "PowerPoint",
    extensions: ".pptx",
  },
  {
    kind: "file",
    contentType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    maxBytes: 25 * MB,
    label: "Word",
    extensions: ".docx",
  },
  {
    kind: "file",
    contentType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    maxBytes: 50 * MB,
    label: "Excel",
    extensions: ".xlsx",
  },
];

export const MEDIA_ACCEPT: Record<MediaKind, string[]> = {
  image: MEDIA_TYPES.filter((t) => t.kind === "image").map((t) => t.contentType),
  video: MEDIA_TYPES.filter((t) => t.kind === "video").map((t) => t.contentType),
  file: MEDIA_TYPES.filter((t) => t.kind === "file").map((t) => t.contentType),
};

/** The type's own cap, or undefined for a type the kind doesn't accept. */
export const limitFor = (kind: MediaKind, contentType: string): MediaTypeLimit | undefined =>
  MEDIA_TYPES.find((t) => t.kind === kind && t.contentType === contentType.trim().toLowerCase());

/** Which kind a content type belongs to (the lists are disjoint), or null. */
export const kindForContentType = (contentType: string): MediaKind | null => {
  const type = contentType.trim().toLowerCase();
  if (!type) return null;
  return (
    (Object.keys(MEDIA_ACCEPT) as MediaKind[]).find((k) => MEDIA_ACCEPT[k].includes(type)) ?? null
  );
};

/** Why a file would be refused before anything is sent, as a translation key and values. */
export type Rejection =
  | { key: "unknownType" }
  | { key: "notAccepted"; type: string }
  | { key: "empty" }
  | { key: "tooLarge"; format: string; max: string; size: string };

export const describeRejection = (kind: MediaKind | null, file: File): Rejection | null => {
  // A browser reports "" for a type it can't identify; the server would count
  // that as a mismatch after the bytes had gone, so say so now.
  if (!file.type) return { key: "unknownType" };
  const limit = kind ? limitFor(kind, file.type) : undefined;
  if (!limit) return { key: "notAccepted", type: file.type };
  if (file.size <= 0) return { key: "empty" };
  if (file.size > limit.maxBytes) {
    return {
      key: "tooLarge",
      format: limit.label,
      max: formatBytes(limit.maxBytes),
      size: formatBytes(file.size),
    };
  }
  return null;
};

/** The rejection in words, for the current locale. */
export const useRejectionText = () => {
  const t = useTranslations("media.rejection");
  return useCallback(
    (rejection: Rejection) => {
      switch (rejection.key) {
        case "notAccepted":
          return t("notAccepted", { type: rejection.type });
        case "tooLarge":
          return t("tooLarge", {
            format: rejection.format,
            max: rejection.max,
            size: rejection.size,
          });
        default:
          return t(rejection.key);
      }
    },
    [t],
  );
};

export const formatBytes = (bytes: number | null): string => {
  if (!bytes) return "—";
  if (bytes < 1024) return `${bytes} B`;
  const units = ["KB", "MB", "GB"];
  let value = bytes / 1024;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit += 1;
  }
  return `${value < 10 ? value.toFixed(1) : Math.round(value)} ${units[unit]}`;
};

/** 1h 05m, 3m 20s, 45s; "—" for nothing. */
export const formatMediaDuration = (seconds: number | null | undefined) => {
  if (!seconds || seconds <= 0) return "—";
  const total = Math.round(seconds);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) return `${h}h ${String(m).padStart(2, "0")}m`;
  if (m > 0) return s > 0 ? `${m}m ${String(s).padStart(2, "0")}s` : `${m}m`;
  return `${s}s`;
};

/** Video and audio share the `video` kind; this tells them apart. */
export const isAudio = (asset: Pick<MediaAsset, "contentType">) =>
  asset.contentType.startsWith("audio/");

/**
 * A published image's permanent link. The gateway redirects it to a fresh
 * signed URL, so it keeps working long after any one signature expires.
 */
export const publicUrlFor = (assetId: string) =>
  `${getApi().baseUrl}/platform/media/public/${assetId}`;

/* ------------------------------- the transport ------------------------------ */

/**
 * Sends the bytes to the ticket's URL — deliberately not through
 * `@datarango/api`, which would stamp our session token onto a request to
 * another origin. The signature in the URL is the only authorization needed.
 * `Content-Type` must match the ticket exactly: the server compares what the
 * store recorded and deletes a mismatch. XHR because fetch has no upload progress.
 */
export const putToTicket = (
  ticket: UploadTicket,
  file: File,
  options: { onProgress?: (fraction: number) => void; signal?: AbortSignal } = {},
): Promise<void> => {
  const uploadUrl = ticket.uploadUrl;
  if (!uploadUrl) return Promise.reject(new UploadError("noUrl"));

  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open(ticket.method, uploadUrl, true);
    xhr.setRequestHeader("Content-Type", ticket.contentType);
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) options.onProgress?.(event.loaded / event.total);
    };
    xhr.onload = () =>
      xhr.status >= 200 && xhr.status < 300
        ? resolve()
        : reject(new UploadError(xhr.status === 403 ? "expired" : "refused", xhr.status));
    // No status at all is almost always CORS or a dropped connection.
    xhr.onerror = () => reject(new UploadError("network"));
    xhr.onabort = () => reject(new DOMException("Upload cancelled", "AbortError"));
    options.signal?.addEventListener("abort", () => xhr.abort(), { once: true });
    xhr.send(file);
  });
};

/** A failed send, named so the UI can say it in the reader's language. */
export class UploadError extends Error {
  constructor(
    readonly reason: "noUrl" | "expired" | "refused" | "network",
    readonly status?: number,
  ) {
    super(reason);
    this.name = "UploadError";
  }
}

export const isAbort = (cause: unknown) =>
  cause instanceof DOMException && cause.name === "AbortError";

/** The words for a failed upload step. */
export const useUploadErrorText = () => {
  const t = useTranslations("media.uploadError");
  return useCallback(
    (cause: unknown, fallback: "start" | "send" | "confirm") => {
      if (cause instanceof UploadError) {
        return cause.reason === "refused"
          ? t("refused", { status: cause.status ?? 0 })
          : t(cause.reason);
      }
      if (cause instanceof ApiError) return cause.message;
      return t(fallback);
    },
    [t],
  );
};

/* --------------------------------- queries --------------------------------- */

const POLL_MS = 5000;

/** Still waiting on work elsewhere (an upload or a transcode). */
export const isSettling = (asset: MediaAsset) =>
  asset.status !== "ready" && asset.status !== "failed";

export interface LibraryQuery {
  kind?: MediaKind;
  /** Undefined for every folder, "" for files in no folder, otherwise that folder. */
  folder?: string;
  search?: string;
  page?: number;
  pageSize?: number;
}

/** The caller's library, newest first; polls only while something is settling. */
export const useMediaLibrary = (query: LibraryQuery) =>
  useApi.query<MediaLibraryPage>(
    [
      ...MEDIA_KEY,
      query.kind ?? "all",
      query.folder ?? "*",
      query.search ?? "",
      String(query.page ?? 1),
      String(query.pageSize ?? ""),
    ],
    "/platform/media",
    {
      orgScoped: false,
      keepPrevious: true,
      params: {
        kind: query.kind,
        // "/" means "in no folder": the client drops empty parameters, and
        // folder names can't contain a slash.
        folder: query.folder === "" ? "/" : query.folder,
        q: query.search || undefined,
        page: query.page,
        pageSize: query.pageSize,
      },
      refetchInterval: (data) => (data?.items.some(isSettling) ? POLL_MS : undefined),
    },
  );

export const useMediaFolders = () =>
  useApi.query<MediaFolder[]>([...MEDIA_KEY, "folders"], "/platform/media/folders", {
    orgScoped: false,
  });

/** One asset, polled until it settles. */
export const useMediaAsset = (assetId: string | null) =>
  useApi.query<MediaAsset>([...MEDIA_KEY, "asset", assetId ?? ""], `/platform/media/${assetId}`, {
    orgScoped: false,
    enabled: !!assetId,
    refetchInterval: (data) => (data && isSettling(data) ? POLL_MS : undefined),
  });

/** A short-lived download URL, asked for at the moment of the click (never cached). */
export const requestDownloadUrl = (assetId: string, api: ApiClient = getApi()) =>
  api.get<{ assetId: string; url: string; expiresAt: string }>(
    `/platform/media/${assetId}/download`,
  );

/** Opens a file or image's signed URL so the browser downloads or shows it. */
export const downloadAsset = async (asset: MediaAsset, api: ApiClient = getApi()) => {
  const { url } = await requestDownloadUrl(asset.id, api);
  const link = document.createElement("a");
  link.href = url;
  link.download = asset.name;
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  document.body.appendChild(link);
  link.click();
  link.remove();
};

/* -------------------------------- mutations -------------------------------- */

export const useCreateUpload = () =>
  useApi.mutation<CreateUploadInput, UploadTicket>("/platform/media/uploads", {
    // The row holds no bytes yet; the list refreshes on completion.
    toast: { error: false },
  });

/**
 * Tells the server the bytes are sent. It checks what the store actually holds,
 * so this can settle as a `failed` asset rather than throwing.
 */
export const useCompleteUpload = () =>
  useApi.mutation<{ assetId: string }, MediaAsset>((v) => `/platform/media/${v.assetId}/complete`, {
    invalidates: [MEDIA_KEY],
    toast: { error: false },
  });

/** Removes an asset and its bytes. `silent` for cleaning up after a cancelled upload. */
export const useDeleteAsset = (options: { silent?: boolean } = {}) => {
  const t = useTranslations("media.toasts");
  return useApi.mutation<{ assetId: string }, { deleted: boolean }>(
    (v) => `/platform/media/${v.assetId}`,
    {
      method: "DELETE",
      invalidates: [MEDIA_KEY],
      toast: options.silent ? { error: false } : { success: t("deleted") },
    },
  );
};

/** Rename and/or move. "" resets the name to the file name or takes it out of its folder. */
export const useUpdateAsset = () => {
  const t = useTranslations("media.toasts");
  return useApi.mutation<{ assetId: string; displayName?: string; folder?: string }, MediaAsset>(
    (v) => `/platform/media/${v.assetId}`,
    { method: "PATCH", invalidates: [MEDIA_KEY], toast: { success: t("saved") } },
  );
};

/** Marks a ready image public so it can be a cover, avatar or logo. */
export const usePublishAsset = () =>
  useApi.mutation<{ assetId: string }, MediaAsset>((v) => `/platform/media/${v.assetId}/publish`, {
    invalidates: [MEDIA_KEY],
    toast: { success: undefined },
  });

/** Puts a ready video or audio from the library onto a lesson. */
export const useAttachToLesson = () =>
  useApi.mutation<{ assetId: string; attachedToKind: "lesson"; attachedToId: string }, MediaAsset>(
    (v) => `/platform/media/${v.assetId}/attach`,
    { invalidates: [MEDIA_KEY] },
  );

/* ------------------------------ one upload, inline ------------------------------ */

export type UploadPhase = "idle" | "requesting" | "sending" | "completing" | "settled" | "error";

/**
 * Drives one upload in place (ticket → bytes → completion), for forms that
 * watch their own upload, like a lesson's video. Background uploads go
 * through the upload queue instead. A cancelled or failed send deletes the
 * pending row so the library doesn't fill with empty entries.
 */
export const useMediaUpload = () => {
  const createUpload = useCreateUpload();
  const completeUpload = useCompleteUpload();
  const deleteAsset = useDeleteAsset({ silent: true });
  const rejectionText = useRejectionText();
  const errorText = useUploadErrorText();

  const [phase, setPhase] = useState<UploadPhase>("idle");
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [asset, setAsset] = useState<MediaAsset | null>(null);
  const [simulated, setSimulated] = useState(false);
  const abort = useRef<AbortController | null>(null);

  const reset = useCallback(() => {
    abort.current = null;
    setPhase("idle");
    setProgress(0);
    setError(null);
    setAsset(null);
    setSimulated(false);
  }, []);

  const cancel = useCallback(() => abort.current?.abort(), []);

  const start = useCallback(
    async (
      kind: MediaKind,
      file: File,
      attach?: UploadAttachment,
      details?: { displayName?: string; folder?: string },
    ): Promise<MediaAsset | null> => {
      const rejection = describeRejection(kind, file);
      if (rejection) {
        setPhase("error");
        setError(rejectionText(rejection));
        return null;
      }

      const controller = new AbortController();
      abort.current = controller;
      setError(null);
      setProgress(0);
      setSimulated(false);
      setPhase("requesting");

      let ticket: UploadTicket;
      try {
        ticket = await createUpload.mutateAsync({
          kind,
          fileName: file.name,
          // Lower-cased: the server's comparison downstream is exact.
          contentType: file.type.toLowerCase(),
          sizeBytes: file.size,
          displayName: details?.displayName,
          folder: details?.folder,
          attachedToKind: attach?.kind,
          attachedToId: attach?.id,
        });
      } catch (cause) {
        setPhase("error");
        setError(errorText(cause, "start"));
        return null;
      }

      setSimulated(ticket.simulated);
      setPhase("sending");
      try {
        if (ticket.simulated) setProgress(1);
        else
          await putToTicket(ticket, file, { onProgress: setProgress, signal: controller.signal });
      } catch (cause) {
        void deleteAsset.mutateAsync({ assetId: ticket.assetId }).catch(() => {});
        setPhase(isAbort(cause) ? "idle" : "error");
        setError(isAbort(cause) ? null : errorText(cause, "send"));
        return null;
      }

      setPhase("completing");
      try {
        const settled = await completeUpload.mutateAsync({ assetId: ticket.assetId });
        setAsset(settled);
        setPhase("settled");
        return settled;
      } catch (cause) {
        setPhase("error");
        setError(errorText(cause, "confirm"));
        return null;
      }
    },
    [createUpload, completeUpload, deleteAsset, rejectionText, errorText],
  );

  return { start, cancel, reset, phase, progress, error, asset, simulated };
};
