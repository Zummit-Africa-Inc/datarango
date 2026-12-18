"use client";

import { useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { ImageIcon, LibraryBig, Trash2, Upload } from "lucide-react";

import { Button, cn } from "@datarango/ui";

import {
  MEDIA_ACCEPT,
  publicUrlFor,
  usePublishAsset,
  useMediaUpload,
  type MediaAsset,
} from "./api";
import { MediaLibraryPicker } from "./picker";

/**
 * An image people see elsewhere: a course cover, an avatar, an org logo.
 * Upload one or pick from the library; either way it's published (only that
 * image becomes viewable, through a permanent link) and the link is handed back.
 */
export const ImageField = ({
  value,
  onChange,
  folder,
  shape = "wide",
  disabled,
  label,
}: {
  /** The current image URL, or null. */
  value: string | null | undefined;
  onChange: (url: string | null) => void;
  /** Where uploads from here are filed, e.g. "Course covers". */
  folder?: string;
  /** "wide" for 16:9 covers, "round" for avatars, "square" for logos. */
  shape?: "wide" | "round" | "square";
  disabled?: boolean;
  /** For screen readers: what the image is. */
  label: string;
}) => {
  const t = useTranslations("media.image");
  const upload = useMediaUpload();
  const publish = usePublishAsset();
  const [picking, setPicking] = useState(false);
  const [broken, setBroken] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  const busy =
    upload.phase === "requesting" ||
    upload.phase === "sending" ||
    upload.phase === "completing" ||
    publish.isPending;

  const use = async (asset: MediaAsset) => {
    await publish.mutateAsync({ assetId: asset.id });
    setBroken(false);
    onChange(publicUrlFor(asset.id));
  };

  const fromFile = async (file: File | undefined) => {
    if (!file) return;
    const asset = await upload.start("image", file, undefined, { folder });
    if (input.current) input.current.value = "";
    if (asset && asset.status === "ready") await use(asset);
  };

  return (
    <div className="flex flex-wrap items-center gap-4">
      <div
        className={cn(
          "bg-muted text-foreground-muted border-border relative grid shrink-0 place-items-center overflow-hidden border",
          shape === "wide" && "aspect-video w-48 rounded-md",
          shape === "round" && "size-20 rounded-full",
          shape === "square" && "size-20 rounded-md",
        )}
      >
        {value && !broken ? (
          <img
            src={value}
            alt={label}
            className="absolute inset-0 size-full object-cover"
            onError={() => setBroken(true)}
          />
        ) : (
          <ImageIcon className="size-6" aria-hidden />
        )}
      </div>

      <div className="space-y-2">
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={disabled || busy}
            onClick={() => input.current?.click()}
          >
            <Upload className="size-4" />
            {busy ? t("working", { percent: Math.round(upload.progress * 100) }) : t("upload")}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={disabled || busy}
            onClick={() => setPicking(true)}
          >
            <LibraryBig className="size-4" />
            {t("library")}
          </Button>
          {value && (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              disabled={disabled || busy}
              onClick={() => onChange(null)}
            >
              <Trash2 className="size-4" />
              {t("remove")}
            </Button>
          )}
        </div>
        <p className="text-foreground-muted text-xs">{t("hint")}</p>
        {upload.error && <p className="text-destructive text-xs">{upload.error}</p>}
        <input
          ref={input}
          type="file"
          accept={MEDIA_ACCEPT.image.join(",")}
          className="sr-only"
          tabIndex={-1}
          aria-hidden
          onChange={(e) => void fromFile(e.target.files?.[0])}
        />
      </div>

      <MediaLibraryPicker
        open={picking}
        onOpenChange={setPicking}
        filter="image"
        title={t("pickTitle")}
        pending={publish.isPending}
        onPick={([asset]) => {
          if (!asset) return;
          void use(asset).then(() => setPicking(false));
        }}
      />
    </div>
  );
};
