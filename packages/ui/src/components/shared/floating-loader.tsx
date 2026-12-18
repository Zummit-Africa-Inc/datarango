"use client";

import { CheckCheck, CircleX, Loader, Maximize2, Minimize2, RotateCcw, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";

import { ProgressBar } from "./progress";
import { Button } from "../ui";
import { cn } from "../../lib";

export type FloatingLoaderStatus = "failed" | "processing" | "uploading" | "uploaded";

export interface FloatingLoaderProps {
  /** Null while there's no estimate yet. */
  estimatedTimeRemainingInSeconds: number | null;
  fileName: string;
  id: string;
  /** 0–100. */
  progress: number;
  sizeInBytes: number;
  status: FloatingLoaderStatus;
  error?: string;
  onCancel?: (id: string) => void;
  onRetry?: (id: string) => void;
}

const active = (status: FloatingLoaderStatus) => status === "uploading" || status === "processing";

/** 1h 05m, 3m 20s, 45s. */
const shortDuration = (seconds: number) => {
  const total = Math.max(1, Math.round(seconds));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) return `${h}h ${String(m).padStart(2, "0")}m`;
  if (m > 0) return `${m}m ${String(s).padStart(2, "0")}s`;
  return `${s}s`;
};

/**
 * Background uploads, Google Drive style: a card in the corner that keeps
 * going while people work elsewhere. Collapsed it shows the overall progress;
 * expanded, each file with its own progress, retry and cancel. Once nothing
 * is running it can be dismissed.
 */
export const FloatingLoaderGroup = ({
  uploads,
  onCancelAll,
  onClose,
}: {
  uploads: FloatingLoaderProps[];
  onCancelAll?: () => void;
  /** Dismisses the card; offered once nothing is uploading. */
  onClose?: () => void;
}) => {
  const [isExpanded, setIsExpanded] = useState(false);
  const t = useTranslations("floatingLoader");

  const running = uploads.filter((u) => active(u.status)).length;
  const failed = uploads.filter((u) => u.status === "failed").length;
  const done = uploads.filter((u) => u.status === "uploaded").length;

  // Average, not sum: two files at 50% are half done, not finished.
  const overall = useMemo(
    () =>
      uploads.length === 0
        ? 0
        : Math.round(
            uploads.reduce((total, u) => total + (u.status === "uploaded" ? 100 : u.progress), 0) /
              uploads.length,
          ),
    [uploads],
  );

  if (uploads.length === 0) return null;

  const title =
    running > 0
      ? t("title", { files: running })
      : failed > 0
        ? t("finishedWithFailures", { done, failed })
        : t("finished", { files: done });

  return (
    <section
      aria-label={t("region")}
      className="bg-card border-border fixed right-4 bottom-4 z-40 w-80 rounded-lg border shadow-lg"
    >
      <div className="flex items-center gap-2 px-3 py-2.5">
        <p
          className="text-foreground min-w-0 flex-1 truncate text-sm font-medium"
          aria-live="polite"
        >
          {title}
        </p>
        <Button
          size="icon-sm"
          variant="ghost"
          onClick={() => setIsExpanded((open) => !open)}
          aria-label={isExpanded ? t("collapse") : t("expand")}
          aria-expanded={isExpanded}
        >
          {isExpanded ? <Minimize2 /> : <Maximize2 />}
        </Button>
        {running > 0
          ? onCancelAll && (
              <Button
                size="icon-sm"
                variant="ghost"
                onClick={onCancelAll}
                aria-label={t("cancelAll")}
              >
                <X />
              </Button>
            )
          : onClose && (
              <Button size="icon-sm" variant="ghost" onClick={onClose} aria-label={t("close")}>
                <X />
              </Button>
            )}
      </div>

      {!isExpanded && running > 0 && (
        <div className="px-3 pb-3">
          <ProgressBar value={overall} size="sm" label={t("overall")} />
        </div>
      )}

      {isExpanded && (
        <ul className="divide-border border-border max-h-72 divide-y overflow-y-auto border-t">
          {uploads.map((upload) => (
            <FloatingLoaderItem key={upload.id} upload={upload} />
          ))}
        </ul>
      )}
    </section>
  );
};

const FloatingLoaderItem = ({ upload }: { upload: FloatingLoaderProps }) => {
  const t = useTranslations("floatingLoader");

  const note =
    upload.status === "failed"
      ? (upload.error ?? t("failed"))
      : upload.status === "processing"
        ? t("processing")
        : upload.status === "uploaded"
          ? t("uploaded")
          : upload.estimatedTimeRemainingInSeconds !== null
            ? t("remaining", { time: shortDuration(upload.estimatedTimeRemainingInSeconds) })
            : t("starting");

  return (
    <li className="flex items-start gap-2 px-3 py-2.5">
      <StatusIcon status={upload.status} />
      <div className="min-w-0 flex-1 space-y-1">
        <p className="text-foreground truncate text-xs font-medium" title={upload.fileName}>
          {upload.fileName}
        </p>
        {upload.status === "uploading" && (
          <ProgressBar value={upload.progress} size="sm" label={upload.fileName} />
        )}
        <p
          className={cn(
            "text-xs",
            upload.status === "failed" ? "text-destructive" : "text-foreground-muted",
          )}
        >
          {note}
        </p>
      </div>
      {upload.status === "failed" && upload.onRetry && (
        <Button
          size="icon-sm"
          variant="ghost"
          onClick={() => upload.onRetry?.(upload.id)}
          aria-label={t("retry", { name: upload.fileName })}
        >
          <RotateCcw />
        </Button>
      )}
      {upload.status === "uploading" && upload.onCancel && (
        <Button
          size="icon-sm"
          variant="ghost"
          onClick={() => upload.onCancel?.(upload.id)}
          aria-label={t("cancel", { name: upload.fileName })}
        >
          <X />
        </Button>
      )}
    </li>
  );
};

const StatusIcon = ({ status }: { status: FloatingLoaderStatus }) => {
  if (active(status)) {
    return <Loader className="text-primary mt-0.5 size-3.5 shrink-0 animate-spin" aria-hidden />;
  }
  if (status === "failed") {
    return <CircleX className="text-destructive mt-0.5 size-3.5 shrink-0" aria-hidden />;
  }
  return <CheckCheck className="text-success mt-0.5 size-3.5 shrink-0" aria-hidden />;
};
