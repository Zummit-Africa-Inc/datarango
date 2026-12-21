"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { Check, Search } from "lucide-react";

import {
  Button,
  cn,
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@datarango/ui";

import {
  formatBytes,
  formatMediaDuration,
  isAudio,
  limitFor,
  useMediaFolders,
  useMediaLibrary,
  type MediaAsset,
  type MediaKind,
} from "./api";
import { iconFor } from "./library";

/** Which library items a picker offers. */
export type LibraryFilter = "image" | "video" | "audio" | "video-or-audio" | "file";

const KIND_FOR: Record<LibraryFilter, MediaKind> = {
  image: "image",
  video: "video",
  audio: "video",
  "video-or-audio": "video",
  file: "file",
};

const matches = (filter: LibraryFilter, asset: MediaAsset) => {
  if (asset.status !== "ready") return false;
  if (filter === "video") return !isAudio(asset);
  if (filter === "audio") return isAudio(asset);
  return true;
};

const ALL = "*";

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
  confirmLabel,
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
  const t = useTranslations("media.picker");
  const [search, setSearch] = useState("");
  const [folder, setFolder] = useState(ALL);
  const [chosen, setChosen] = useState<MediaAsset[]>([]);
  const folders = useMediaFolders();
  const { data, isLoading } = useMediaLibrary({
    kind: KIND_FOR[filter],
    folder: folder === ALL ? undefined : folder,
    search: search.trim(),
    pageSize: 100,
  });

  const items = useMemo(
    () => (data?.items ?? []).filter((a) => matches(filter, a)),
    [data, filter],
  );

  const toggle = (asset: MediaAsset) =>
    setChosen((current) =>
      multiple
        ? current.some((c) => c.id === asset.id)
          ? current.filter((c) => c.id !== asset.id)
          : [...current, asset]
        : [asset],
    );

  const close = (next: boolean) => {
    if (!next) {
      setChosen([]);
      setSearch("");
      setFolder(ALL);
    }
    onOpenChange(next);
  };

  const label = confirmLabel ?? t("use");

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{t("description")}</DialogDescription>
        </DialogHeader>

        <div className="flex gap-2">
          <div className="relative flex-1">
            <Search className="text-foreground-muted pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2" />
            <Input
              aria-label={t("search")}
              className="pl-9"
              placeholder={t("search")}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <Select value={folder} onValueChange={setFolder}>
            <SelectTrigger className="w-44" aria-label={t("folder")}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>{t("allFolders")}</SelectItem>
              {(folders.data ?? []).map((f) => (
                <SelectItem key={f.name} value={f.name}>
                  {f.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <ul
          role="listbox"
          aria-multiselectable={multiple}
          aria-label={t("items")}
          className="border-border divide-border max-h-96 divide-y overflow-y-auto rounded-md border"
        >
          {isLoading ? (
            <li className="text-foreground-muted p-4 text-sm">{t("loading")}</li>
          ) : items.length === 0 ? (
            <li className="text-foreground-muted p-4 text-sm">
              {search ? t("noMatch") : t("empty")}
            </li>
          ) : (
            items.map((asset) => {
              const Icon = iconFor(asset);
              const active = chosen.some((c) => c.id === asset.id);
              const limit = limitFor(asset.kind, asset.contentType);
              return (
                <li key={asset.id}>
                  <button
                    type="button"
                    role="option"
                    aria-selected={active}
                    onClick={() => toggle(asset)}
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
                        {asset.name}
                      </span>
                      <span className="text-foreground-muted block text-xs">
                        {limit?.label ?? asset.contentType}
                        {asset.sizeBytes ? ` · ${formatBytes(asset.sizeBytes)}` : ""}
                        {asset.durationSeconds
                          ? ` · ${formatMediaDuration(asset.durationSeconds)}`
                          : ""}
                        {asset.folder ? ` · ${asset.folder}` : ""}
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
            <Button variant="outline">{t("cancel")}</Button>
          </DialogClose>
          <Button disabled={chosen.length === 0 || pending} onClick={() => onPick(chosen)}>
            {pending
              ? t("adding")
              : chosen.length > 1
                ? t("useMany", { label, count: chosen.length })
                : label}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
