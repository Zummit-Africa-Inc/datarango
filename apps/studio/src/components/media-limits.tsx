"use client";

import { Info } from "lucide-react";

import { MEDIA_TYPES, formatBytes, type MediaKind } from "@/hooks/media";

const GROUPS: { kind: MediaKind; audio?: boolean; label: string }[] = [
  { kind: "video", label: "Video" },
  { kind: "video", audio: true, label: "Audio" },
  { kind: "image", label: "Images" },
  { kind: "file", label: "Files" },
];

/** What can be uploaded and how big each type may be, from the table the server enforces. */
export const MediaLimits = () => (
  <details className="border-border bg-card group rounded-lg border text-sm">
    <summary className="text-foreground flex cursor-pointer items-center gap-2 px-4 py-3 font-medium">
      <Info className="text-foreground-muted size-4" />
      What you can upload, and size limits
    </summary>
    <div className="border-border grid gap-4 border-t px-4 py-4 sm:grid-cols-2 xl:grid-cols-4">
      {GROUPS.map((group) => {
        const types = MEDIA_TYPES.filter(
          (t) =>
            t.kind === group.kind &&
            (group.kind !== "video" || t.contentType.startsWith("audio/") === !!group.audio),
        );
        return (
          <div key={group.label}>
            <p className="text-foreground-muted mb-1.5 text-xs font-medium tracking-[0.06em] uppercase">
              {group.label}
            </p>
            <ul className="space-y-1">
              {types.map((t) => (
                <li key={t.contentType} className="flex justify-between gap-3">
                  <span className="text-foreground">
                    {t.label} <span className="text-foreground-muted text-xs">{t.extensions}</span>
                  </span>
                  <span className="text-foreground-muted tabular-nums">
                    {formatBytes(t.maxBytes)}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        );
      })}
    </div>
  </details>
);
