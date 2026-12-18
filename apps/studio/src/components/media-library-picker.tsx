"use client";

import { Check, FileText, Film, Music, Search } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";

import {
  Button,
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  cn,
} from "@datarango/ui";

import { formatDuration } from "@/lib/media-platforms";
import {
  formatBytes,
  limitFor,
  useMediaLibrary,
  type MediaAsset,
  type MediaKind,
} from "@/hooks/media";

/** Which library items a picker offers. */
export type LibraryFilter = "video" | "audio" | "video-or-audio" | "file";

const KIND_FOR: Record<LibraryFilter, MediaKind> = {
  video: "video",
  audio: "video",
  "video-or-audio": "video",
  file: "file",
};

const matches = (filter: LibraryFilter, asset: MediaAsset) => {
  if (asset.status !== "ready") return false;
  if (filter === "video") return asset.contentType.startsWith("video/");
  if (filter === "audio") return asset.contentType.startsWith("audio/");
  return true;
};

const iconFor = (asset: MediaAsset) =>
  asset.contentType.startsWith("audio/")
    ? Music
    : asset.contentType.startsWith("video/")
      ? Film
      : FileText;

/**
 * Choose from what's already in the media library instead of uploading again.
 * Only ready items are offered: a video still transcoding has nothing to play.
 */
export const MediaLibraryPicker = ({
  open,
  onOpenChange,
  filter,
  multiple = false,
  title,
  confirmLabel = "Use",
  pending,
  onPick,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  filter: LibraryFilter;
  multiple?: boolean;
  title: string;
  confirmLabel?: string;
  pending?: boolean;
  onPick: (assets: MediaAsset[]) => void;
}) => {
  const [search, setSearch] = useState("");
  const [chosen, setChosen] = useState<string[]>([]);
  const { data, isLoading } = useMediaLibrary({ kind: KIND_FOR[filter], pageSize: 100 });

  const items = useMemo(() => {
    const term = search.trim().toLowerCase();
    return (data?.items ?? [])
      .filter((a) => matches(filter, a))
      .filter((a) => !term || a.fileName.toLowerCase().includes(term));
  }, [data, filter, search]);

  const toggle = (id: string) =>
    setChosen((current) =>
      multiple ? (current.includes(id) ? current.filter((c) => c !== id) : [...current, id]) : [id],
    );

  const close = (next: boolean) => {
    if (!next) {
      setChosen([]);
      setSearch("");
    }
    onOpenChange(next);
  };

  const picked = (data?.items ?? []).filter((a) => chosen.includes(a.id));

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>
            From your media library. Upload new files on the{" "}
            <Link href="/media" className="text-primary underline-offset-2 hover:underline">
              Media Library
            </Link>{" "}
            page.
          </DialogDescription>
        </DialogHeader>

        <div className="relative">
          <Search className="text-foreground-muted pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2" />
          <Input
            className="pl-9"
            placeholder="Search by file name"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <ul
          role="listbox"
          aria-multiselectable={multiple}
          aria-label="Library items"
          className="border-border divide-border max-h-96 divide-y overflow-y-auto rounded-md border"
        >
          {isLoading ? (
            <li className="text-foreground-muted p-4 text-sm">Loading your library…</li>
          ) : items.length === 0 ? (
            <li className="text-foreground-muted p-4 text-sm">
              {search
                ? "Nothing matches that name."
                : "Nothing ready here yet. Uploads appear once they finish processing."}
            </li>
          ) : (
            items.map((asset) => {
              const Icon = iconFor(asset);
              const active = chosen.includes(asset.id);
              const limit = limitFor(asset.kind, asset.contentType);
              return (
                <li key={asset.id}>
                  <button
                    type="button"
                    role="option"
                    aria-selected={active}
                    onClick={() => toggle(asset.id)}
                    onDoubleClick={() => !multiple && onPick([asset])}
                    className={cn(
                      "hover:bg-muted/50 flex w-full items-center gap-3 px-3 py-2.5 text-left transition-colors",
                      active && "bg-primary-soft",
                    )}
                  >
                    <span className="bg-muted text-foreground-muted grid size-9 shrink-0 place-items-center rounded-md">
                      <Icon className="size-4" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="text-foreground block truncate text-sm font-medium">
                        {asset.fileName}
                      </span>
                      <span className="text-foreground-muted block text-xs">
                        {limit?.label ?? asset.contentType}
                        {asset.sizeBytes ? ` · ${formatBytes(asset.sizeBytes)}` : ""}
                        {asset.durationSeconds
                          ? ` · ${formatDuration(Math.round(asset.durationSeconds))}`
                          : ""}
                      </span>
                    </span>
                    {active && <Check className="text-primary size-4 shrink-0" />}
                  </button>
                </li>
              );
            })
          )}
        </ul>

        <DialogFooter>
          <DialogClose asChild>
            <Button variant="outline">Cancel</Button>
          </DialogClose>
          <Button disabled={picked.length === 0 || pending} onClick={() => onPick(picked)}>
            {pending
              ? "Adding…"
              : picked.length > 1
                ? `${confirmLabel} ${picked.length} items`
                : confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
