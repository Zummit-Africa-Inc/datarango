"use client";

import { useScopedApi } from "@datarango/api";
import MuxPlayer from "@mux/mux-player-react";
import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { AlertCircle, Download, Eye, File, LoaderCircle } from "lucide-react";

import {
  Badge,
  Button,
  cn,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@datarango/ui";

import {
  isAudio,
  formatBytes,
  formatMediaDuration,
  requestDownloadUrl,
  type MediaAsset,
  type MediaStatus,
} from "./api";

const STATUS_VARIANT: Record<MediaStatus, "outline" | "warning" | "success" | "destructive"> = {
  pending: "outline",
  uploaded: "outline",
  processing: "warning",
  ready: "success",
  failed: "destructive",
};

/** The upload lifecycle, said plainly: "uploaded" and "processing" are different waits for video. */
export const MediaStatusBadge = ({ status }: { status: MediaStatus }) => {
  const t = useTranslations("media.status");
  return <Badge variant={STATUS_VARIANT[status]}>{t(status)}</Badge>;
};

/** Shows an image, plays a video, or offers a file to open. Links are signed at the moment of opening. */
export const MediaPreview = ({
  asset,
  open,
  onOpenChange,
}: {
  asset: MediaAsset;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) => {
  const t = useTranslations("media.preview");
  const api = useScopedApi();
  const [url, setUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const needsUrl = open && asset.status === "ready" && asset.kind !== "video";

  useEffect(() => {
    setUrl(null);
    setFailed(false);
    if (!needsUrl) return;
    let cancelled = false;
    requestDownloadUrl(asset.id, api)
      .then((r) => !cancelled && setUrl(r.url))
      .catch(() => !cancelled && setFailed(true));
    return () => {
      cancelled = true;
    };
  }, [asset.id, needsUrl, api]);

  const centered = (icon: React.ReactNode, text: string, hint?: string) => (
    <div className="flex flex-col items-center gap-2 p-6 text-center">
      {icon}
      <p className="text-sm font-medium">{text}</p>
      {hint && <p className="text-foreground-muted text-xs">{hint}</p>}
    </div>
  );

  const body = () => {
    if (asset.status === "failed") {
      return centered(
        <AlertCircle className="text-destructive size-8" />,
        t("failed"),
        asset.error ?? undefined,
      );
    }
    if (asset.status !== "ready") {
      return centered(
        <LoaderCircle className="text-foreground-muted size-8 animate-spin" />,
        asset.status === "processing" ? t("processing") : t("waiting"),
        t("moment"),
      );
    }
    if (asset.kind === "video") {
      if (!asset.muxPlaybackId)
        return centered(<AlertCircle className="text-foreground-muted size-8" />, t("noPlayback"));
      // Mux streams are HLS, which only Safari plays in a bare <video>;
      // the Mux player plays them everywhere, audio included.
      const audio = isAudio(asset);
      return (
        <MuxPlayer
          playbackId={asset.muxPlaybackId}
          streamType="on-demand"
          audio={audio}
          metadata={{ video_id: asset.id, video_title: asset.name }}
          accentColor="var(--primary)"
          className={cn("w-full", !audio && "aspect-video")}
        />
      );
    }
    if (failed)
      return centered(<AlertCircle className="text-destructive size-8" />, t("linkFailed"));
    if (!url)
      return centered(
        <LoaderCircle className="text-foreground-muted size-8 animate-spin" />,
        t("preparing"),
      );
    if (asset.kind === "image") {
      return <img src={url} alt={asset.name} className="max-h-[60vh] max-w-full object-contain" />;
    }
    return (
      <div className="flex flex-col items-center gap-3 p-8 text-center">
        <File className="text-foreground-muted size-12" />
        <p className="text-sm font-medium">{asset.name}</p>
        <Button asChild variant="outline">
          <a href={url} target="_blank" rel="noopener noreferrer">
            <Eye className="size-4" />
            {t("open")}
          </a>
        </Button>
      </div>
    );
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[85vh] flex-col overflow-hidden sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{asset.name}</DialogTitle>
          <DialogDescription>
            {formatBytes(asset.sizeBytes)}
            {asset.durationSeconds ? ` · ${formatMediaDuration(asset.durationSeconds)}` : null}
            {asset.folder ? ` · ${asset.folder}` : null}
          </DialogDescription>
        </DialogHeader>
        <div className="bg-muted flex min-h-32 flex-1 items-center justify-center overflow-hidden rounded-lg">
          {body()}
        </div>
        {url && (
          <DialogFooter>
            <Button asChild>
              <a href={url} download={asset.name}>
                <Download className="size-4" />
                {t("download")}
              </a>
            </Button>
          </DialogFooter>
        )}
      </DialogContent>
    </Dialog>
  );
};
