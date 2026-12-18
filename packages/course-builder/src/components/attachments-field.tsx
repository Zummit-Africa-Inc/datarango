"use client";

import { useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { FileText, Library, Link2, Paperclip, Trash2, Upload } from "lucide-react";

import { uuidv7 } from "@datarango/api";
import { Button, Input } from "@datarango/ui";

import { UploadProgress } from "./upload-progress";
import type { LessonAttachment } from "../hooks/catalog";
import {
  MEDIA_ACCEPT,
  MEDIA_TYPES,
  MediaLibraryPicker,
  formatBytes,
  useMediaUpload,
} from "@datarango/media";

/** File kinds and their caps, from the same table the server enforces. */
const FILE_TYPES = MEDIA_TYPES.filter((type) => type.kind === "file");

/**
 * Files that go with a lesson: uploads to the media library (PDF, CSV, ZIP,
 * text) or links to something hosted elsewhere. An upload is kept by asset
 * id, a link by its address.
 */
export const AttachmentsField = ({
  value,
  onChange,
  disabled,
}: {
  value: LessonAttachment[];
  onChange: (next: LessonAttachment[]) => void;
  disabled?: boolean;
}) => {
  const t = useTranslations("courseBuilder.attachments");
  // "PDF up to 50 MB, CSV up to 200 MB, …"
  const fileCaps = FILE_TYPES.map((type) =>
    t("cap", { type: type.label, size: formatBytes(type.maxBytes) }),
  ).join(", ");
  const input = useRef<HTMLInputElement>(null);
  const upload = useMediaUpload();
  const [linkName, setLinkName] = useState("");
  const [linkUrl, setLinkUrl] = useState("");
  const [libraryOpen, setLibraryOpen] = useState(false);

  const addFile = async (file: File) => {
    const asset = await upload.start("file", file);
    if (!asset || asset.status === "failed") return;
    onChange([
      ...value,
      {
        id: asset.id,
        name: file.name,
        url: null,
        mimeType: asset.contentType,
        sizeBytes: asset.sizeBytes ?? file.size,
      },
    ]);
    upload.reset();
  };

  const linkValid = /^https?:\/\/\S+$/i.test(linkUrl.trim());
  const addLink = () => {
    if (!linkValid) return;
    onChange([
      ...value,
      {
        id: uuidv7(),
        name: linkName.trim() || new URL(linkUrl.trim()).hostname,
        url: linkUrl.trim(),
        mimeType: "text/uri-list",
        sizeBytes: 0,
      },
    ]);
    setLinkName("");
    setLinkUrl("");
  };

  return (
    <div className="space-y-3">
      {value.length > 0 && (
        <ul className="border-border divide-border divide-y rounded-md border">
          {value.map((a) => (
            <li key={a.id} className="flex items-center gap-3 px-3 py-2 text-sm">
              {a.url ? (
                <Link2 className="text-foreground-muted size-4 shrink-0" />
              ) : (
                <FileText className="text-foreground-muted size-4 shrink-0" />
              )}
              <span className="text-foreground min-w-0 flex-1 truncate">{a.name}</span>
              <span className="text-foreground-muted shrink-0 text-xs">
                {a.url ? new URL(a.url).hostname : formatBytes(a.sizeBytes)}
              </span>
              {!disabled && (
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  aria-label={t("remove", { name: a.name })}
                  onClick={() => onChange(value.filter((x) => x.id !== a.id))}
                >
                  <Trash2 className="size-3.5" />
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}

      {!disabled && (
        <div className="grid gap-3 md:grid-cols-[auto_minmax(0,1fr)]">
          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={upload.phase === "sending" || upload.phase === "requesting"}
              onClick={() => input.current?.click()}
            >
              <Upload className="size-4" />
              {t("upload")}
            </Button>
            <Button type="button" variant="ghost" size="sm" onClick={() => setLibraryOpen(true)}>
              <Library className="size-4" />
              {t("fromLibrary")}
            </Button>
            <input
              ref={input}
              type="file"
              className="hidden"
              accept={MEDIA_ACCEPT.file.join(",")}
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void addFile(file);
                e.target.value = "";
              }}
            />
          </div>
          <div className="flex gap-2">
            <Input
              className="h-8 w-40"
              placeholder={t("linkName")}
              value={linkName}
              onChange={(e) => setLinkName(e.target.value)}
              aria-label={t("linkNameAria")}
            />
            <Input
              className="h-8 min-w-0 flex-1"
              placeholder="https://…"
              value={linkUrl}
              onChange={(e) => setLinkUrl(e.target.value)}
              aria-label={t("linkAddress")}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  addLink();
                }
              }}
            />
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={!linkValid}
              onClick={addLink}
            >
              <Paperclip className="size-4" />
              {t("addLink")}
            </Button>
          </div>
        </div>
      )}

      {(upload.phase === "sending" ||
        upload.phase === "requesting" ||
        upload.phase === "completing") && (
        <UploadProgress fraction={upload.progress} onCancel={upload.cancel} />
      )}
      {upload.error && <p className="text-destructive text-xs">{upload.error}</p>}
      <p className="text-foreground-muted text-xs">{fileCaps}.</p>
      <MediaLibraryPicker
        open={libraryOpen}
        onOpenChange={setLibraryOpen}
        filter="file"
        multiple
        title={t("libraryTitle")}
        confirmLabel={t("libraryConfirm")}
        onPick={(assets) => {
          const have = new Set(value.map((a) => a.id));
          onChange([
            ...value,
            ...assets
              .filter((a) => !have.has(a.id))
              .map((a) => ({
                id: a.id,
                name: a.fileName,
                url: null,
                mimeType: a.contentType,
                sizeBytes: a.sizeBytes ?? 0,
              })),
          ]);
          setLibraryOpen(false);
        }}
      />
    </div>
  );
};
