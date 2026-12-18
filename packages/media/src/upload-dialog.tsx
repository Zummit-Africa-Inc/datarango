"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Upload, X } from "lucide-react";

import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  Input,
  Label,
} from "@datarango/ui";

import {
  MEDIA_ACCEPT,
  describeRejection,
  formatBytes,
  kindForContentType,
  useRejectionText,
  type MediaAsset,
  type MediaKind,
} from "./api";
import { useScopedApi } from "@datarango/api";

import { FolderInput } from "./folder-input";
import { useUploadQueue } from "./upload-queue";

interface Pending {
  key: string;
  file: File;
  name: string;
}

/** File name without its extension, as a starting display name. */
const baseName = (fileName: string) => fileName.replace(/\.[^.]+$/, "");

/** The name the library will show, and what clashes are judged on (with the type). */
const shownName = (p: Pending) => p.name.trim().replace(/\s+/g, " ") || p.file.name;
const clashKey = (name: string, type: string) => `${name.toLowerCase()}\u0000${type.toLowerCase()}`;

/**
 * Adds files to the library in the background. Each file gets a name (the
 * file's own by default) and they share a folder. Once sent to the queue the
 * dialog closes; progress shows in the corner card, so people can keep working.
 */
export const MediaUploadDialog = ({
  kinds,
  defaultFolder = "",
  trigger,
  onSettled,
}: {
  /** Which kinds to accept; all by default. */
  kinds?: MediaKind[];
  defaultFolder?: string;
  trigger?: React.ReactNode;
  onSettled?: (asset: MediaAsset) => void;
}) => {
  const t = useTranslations("media.upload");
  const queue = useUploadQueue();
  const rejectionText = useRejectionText();
  const [open, setOpen] = useState(false);
  const [files, setFiles] = useState<Pending[]>([]);
  const [folder, setFolder] = useState(defaultFolder);
  const input = useRef<HTMLInputElement>(null);

  const allowed = kinds ?? (Object.keys(MEDIA_ACCEPT) as MediaKind[]);
  const accept = allowed.flatMap((k) => MEDIA_ACCEPT[k]).join(",");

  // Names the library already has for that file type, asked as people type.
  const [taken, setTaken] = useState<Set<string>>(new Set());
  const api = useScopedApi();
  const checkKey = files.map((p) => clashKey(shownName(p), p.file.type)).join("|");
  useEffect(() => {
    if (files.length === 0) return;
    let live = true;
    const timer = window.setTimeout(() => {
      api
        .post<{ name: string; contentType: string }[]>("/platform/media/names/check", {
          items: files.map((p) => ({ name: shownName(p), contentType: p.file.type })),
        })
        .then((hits) => {
          if (live) setTaken(new Set(hits.map((h) => clashKey(h.name.trim(), h.contentType))));
        })
        // The server refuses duplicates anyway; this is only an early warning.
        .catch(() => undefined);
    }, 300);
    return () => {
      live = false;
      window.clearTimeout(timer);
    };
  }, [checkKey]);

  const problems = files.map((p, index) => {
    const key = clashKey(shownName(p), p.file.type);
    if (taken.has(key)) return t("nameTaken");
    if (files.some((o, i) => i < index && clashKey(shownName(o), o.file.type) === key))
      return t("nameRepeated");
    const kind = kindForContentType(p.file.type);
    if (kind && !allowed.includes(kind))
      return rejectionText({ key: "notAccepted", type: p.file.type });
    const rejection = describeRejection(kind, p.file);
    return rejection ? rejectionText(rejection) : null;
  });
  const ready = files.length > 0 && problems.every((p) => p === null);

  const close = (next: boolean) => {
    if (!next) {
      setFiles([]);
      setFolder(defaultFolder);
      if (input.current) input.current.value = "";
    }
    setOpen(next);
  };

  const add = (list: FileList | null) => {
    if (!list) return;
    const added = Array.from(list).map((file) => ({
      key: crypto.randomUUID(),
      file,
      name: baseName(file.name),
    }));
    setFiles((current) => [...current, ...added]);
    if (input.current) input.current.value = "";
  };

  const send = () => {
    queue.enqueue(
      files.map((p) => ({
        file: p.file,
        // Only sent when it differs, so the library falls back to the file name.
        displayName: p.name.trim() && p.name.trim() !== p.file.name ? p.name.trim() : undefined,
        folder: folder.trim() || undefined,
        onSettled,
      })),
    );
    close(false);
  };

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogTrigger asChild>
        {trigger ?? (
          <Button size="sm">
            <Upload className="size-4" />
            {t("button")}
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{t("title")}</DialogTitle>
          <DialogDescription>{t("description")}</DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-1">
          <label
            className="border-border hover:bg-muted/50 flex cursor-pointer flex-col items-center gap-1 rounded-lg border border-dashed px-4 py-6 text-center"
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              add(e.dataTransfer.files);
            }}
          >
            <Upload className="text-foreground-muted size-5" />
            <span className="text-foreground text-sm font-medium">{t("choose")}</span>
            <span className="text-foreground-muted text-xs">{t("chooseHint")}</span>
            <input
              ref={input}
              type="file"
              multiple
              accept={accept}
              className="sr-only"
              onChange={(e) => add(e.target.files)}
            />
          </label>

          {files.length > 0 && (
            <ul className="divide-border border-border max-h-64 divide-y overflow-y-auto rounded-md border">
              {files.map((p, index) => (
                <li key={p.key} className="space-y-1 px-3 py-2">
                  <div className="flex items-center gap-2">
                    <Input
                      aria-label={t("nameFor", { file: p.file.name })}
                      value={p.name}
                      maxLength={200}
                      onChange={(e) =>
                        setFiles((current) =>
                          current.map((c) =>
                            c.key === p.key ? { ...c, name: e.target.value } : c,
                          ),
                        )
                      }
                    />
                    <Button
                      size="icon-sm"
                      variant="ghost"
                      aria-label={t("remove", { file: p.file.name })}
                      onClick={() => setFiles((current) => current.filter((c) => c.key !== p.key))}
                    >
                      <X />
                    </Button>
                  </div>
                  <p className="text-foreground-muted truncate text-xs">
                    {p.file.name} · {formatBytes(p.file.size)}
                  </p>
                  {problems[index] && <p className="text-destructive text-xs">{problems[index]}</p>}
                </li>
              ))}
            </ul>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="media-upload-folder">{t("folder")}</Label>
            <FolderInput id="media-upload-folder" value={folder} onChange={setFolder} />
          </div>
        </div>

        <DialogFooter>
          <Button variant="ghost" onClick={() => close(false)}>
            {t("cancel")}
          </Button>
          <Button disabled={!ready} onClick={send}>
            {t("send", { count: files.length })}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
