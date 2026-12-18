"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useQueryClient } from "@tanstack/react-query";

import { getApi, scopedClient, useApiPathScope } from "@datarango/api";
import { FloatingLoaderGroup, type FloatingLoaderProps } from "@datarango/ui";

import {
  MEDIA_KEY,
  describeRejection,
  isAbort,
  kindForContentType,
  putToTicket,
  useRejectionText,
  useUploadErrorText,
  type MediaAsset,
  type UploadAttachment,
  type UploadTicket,
} from "./api";

/** One file to send in the background. */
export interface QueuedUpload {
  file: File;
  displayName?: string;
  folder?: string;
  attach?: UploadAttachment;
  /** Called once the server has the file (it may still be transcoding). */
  onSettled?: (asset: MediaAsset) => void;
  /** The API path scope it was queued under (set by useUploadQueue). */
  scope?: string;
}

type ItemStatus = "queued" | "uploading" | "processing" | "uploaded" | "failed" | "cancelled";

interface Item extends QueuedUpload {
  id: string;
  status: ItemStatus;
  progress: number;
  startedAt: number | null;
  error?: string;
}

interface UploadQueue {
  /** Adds files; they start as soon as a slot is free. Returns their queue ids. */
  enqueue: (uploads: QueuedUpload[]) => string[];
  /** How many are queued or sending. */
  busy: number;
}

const QueueContext = createContext<UploadQueue | null>(null);

/** Two at a time: enough to overlap round trips without starving one large file. */
const CONCURRENCY = 2;

/**
 * Background uploads for the whole app: wrap the app's layout once, and any
 * page can hand files over and move on. The floating card in the corner shows
 * progress and offers retry and cancel. Every upload goes ticket → bytes →
 * completion like the inline flow; a cancelled or failed send deletes its
 * pending row.
 */
export const UploadQueueProvider = ({ children }: { children: React.ReactNode }) => {
  const [items, setItems] = useState<Item[]>([]);
  const controllers = useRef(new Map<string, AbortController>());
  const queryClient = useQueryClient();
  const rejectionText = useRejectionText();
  const errorText = useUploadErrorText();

  const patch = useCallback(
    (id: string, change: Partial<Item>) =>
      setItems((current) =>
        current.map((item) => (item.id === id ? { ...item, ...change } : item)),
      ),
    [],
  );

  const run = useCallback(
    async (item: Item) => {
      const kind = kindForContentType(item.file.type);
      const rejection = describeRejection(kind, item.file);
      if (!kind || rejection) {
        patch(item.id, {
          status: "failed",
          error: rejection ? rejectionText(rejection) : undefined,
        });
        return;
      }

      const controller = new AbortController();
      controllers.current.set(item.id, controller);
      patch(item.id, { status: "uploading", progress: 0, startedAt: Date.now(), error: undefined });

      const api = scopedClient(item.scope ?? "", getApi());
      let ticket: UploadTicket;
      try {
        ticket = await api.post<UploadTicket>("/platform/media/uploads", {
          kind,
          fileName: item.file.name,
          contentType: item.file.type.toLowerCase(),
          sizeBytes: item.file.size,
          displayName: item.displayName || undefined,
          folder: item.folder || undefined,
          attachedToKind: item.attach?.kind,
          attachedToId: item.attach?.id,
        });
      } catch (cause) {
        controllers.current.delete(item.id);
        patch(item.id, { status: "failed", error: errorText(cause, "start") });
        return;
      }

      try {
        if (!ticket.simulated) {
          await putToTicket(ticket, item.file, {
            signal: controller.signal,
            onProgress: (fraction) => patch(item.id, { progress: Math.round(fraction * 100) }),
          });
        }
      } catch (cause) {
        controllers.current.delete(item.id);
        void api.delete(`/platform/media/${ticket.assetId}`).catch(() => {});
        patch(
          item.id,
          isAbort(cause)
            ? { status: "cancelled" }
            : { status: "failed", error: errorText(cause, "send") },
        );
        return;
      }

      controllers.current.delete(item.id);
      patch(item.id, { status: "processing", progress: 100 });
      try {
        const asset = await api.post<MediaAsset>(`/platform/media/${ticket.assetId}/complete`);
        void queryClient.invalidateQueries({ queryKey: MEDIA_KEY });
        if (asset.status === "failed") {
          patch(item.id, { status: "failed", error: asset.error ?? undefined });
          return;
        }
        patch(item.id, { status: "uploaded" });
        item.onSettled?.(asset);
      } catch (cause) {
        patch(item.id, { status: "failed", error: errorText(cause, "confirm") });
      }
    },
    [patch, queryClient, rejectionText, errorText],
  );

  // Start queued items whenever a slot frees up.
  useEffect(() => {
    const sending = items.filter(
      (i) => i.status === "uploading" || i.status === "processing",
    ).length;
    const free = CONCURRENCY - sending;
    if (free <= 0) return;
    items
      .filter((i) => i.status === "queued")
      .slice(0, free)
      .forEach((i) => {
        // Mark first so the next render doesn't start it twice.
        patch(i.id, { status: "uploading", progress: 0, startedAt: Date.now() });
        void run(i);
      });
  }, [items, patch, run]);

  // Leaving with uploads running would lose them; let the browser ask first.
  const busy = items.filter((i) => i.status === "queued" || i.status === "uploading").length;
  useEffect(() => {
    if (busy === 0) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [busy]);

  const enqueue = useCallback((uploads: QueuedUpload[]) => {
    const added = uploads.map<Item>((upload) => ({
      ...upload,
      id: crypto.randomUUID(),
      status: "queued",
      progress: 0,
      startedAt: null,
    }));
    setItems((current) => [...current, ...added]);
    return added.map((a) => a.id);
  }, []);

  const cancel = useCallback(
    (id: string) => {
      const controller = controllers.current.get(id);
      if (controller) controller.abort();
      else patch(id, { status: "cancelled" });
    },
    [patch],
  );

  const cancelAll = useCallback(() => {
    controllers.current.forEach((controller) => controller.abort());
    setItems((current) =>
      current.map((i) => (i.status === "queued" ? { ...i, status: "cancelled" } : i)),
    );
  }, []);

  const retry = useCallback(
    (id: string) => patch(id, { status: "queued", progress: 0, error: undefined }),
    [patch],
  );

  const loaders = useMemo<FloatingLoaderProps[]>(
    () =>
      items
        .filter((i) => i.status !== "cancelled")
        .map((i) => ({
          id: i.id,
          fileName: i.displayName || i.file.name,
          sizeInBytes: i.file.size,
          progress: i.progress,
          status:
            i.status === "queued" || i.status === "uploading"
              ? "uploading"
              : i.status === "processing"
                ? "processing"
                : i.status === "failed"
                  ? "failed"
                  : "uploaded",
          estimatedTimeRemainingInSeconds: remaining(i),
          error: i.error,
          onCancel: cancel,
          onRetry: retry,
        })),
    [items, cancel, retry],
  );

  const value = useMemo(() => ({ enqueue, busy }), [enqueue, busy]);

  return (
    <QueueContext.Provider value={value}>
      {children}
      <FloatingLoaderGroup uploads={loaders} onCancelAll={cancelAll} onClose={() => setItems([])} />
    </QueueContext.Provider>
  );
};

/** Seconds left from the average rate so far; null until there's enough to go on. */
const remaining = (item: Item): number | null => {
  if (item.status !== "uploading" || !item.startedAt || item.progress < 2) return null;
  const elapsed = (Date.now() - item.startedAt) / 1000;
  return (elapsed / item.progress) * (100 - item.progress);
};

export const useUploadQueue = (): UploadQueue => {
  const queue = useContext(QueueContext);
  if (!queue) throw new Error("useUploadQueue needs an UploadQueueProvider above it.");
  // The provider sits at the app root; stamp each upload with the scope of
  // the page that queued it (admin's platform library, say).
  const scope = useApiPathScope();
  return useMemo(
    () => ({
      busy: queue.busy,
      enqueue: (uploads: QueuedUpload[]) => queue.enqueue(uploads.map((u) => ({ scope, ...u }))),
    }),
    [queue, scope],
  );
};
