"use client";

import { useEffect, useState } from "react";
import { AlertCircle, Download, Eye, File, LoaderCircle, RefreshCw } from "lucide-react";

import { formatDuration } from "@/lib/media-platforms";
import { formatBytes, MediaAsset, MediaKind, requestDownloadUrl } from "@/hooks/media";
import {
  Button,
  cn,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@datarango/ui";

interface Props {
  asset: MediaAsset;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onRetry?: (asset: MediaAsset) => void;
}

const DIALOG_CLASSNAMES: Record<MediaKind, string> = {
  file: "",
  image: "",
  video: "aspect-video",
};

const getAssetUrl = async (asset: MediaAsset) => (await requestDownloadUrl(asset.id)).url;

const getPlaybackUrl = (playbackId: string) => `https://stream.mux.com/${playbackId}.m3u8`;

export const MediaPreview = ({ asset, onOpenChange, open, onRetry }: Props) => {
  const baseClassName = DIALOG_CLASSNAMES[asset.kind];
  const [assetUrl, setAssetUrl] = useState<string | null>(null);
  const [assetUrlError, setAssetUrlError] = useState<string | null>(null);

  useEffect(() => {
    if (!open || asset.status !== "ready" || asset.kind === "video") {
      setAssetUrl(null);
      setAssetUrlError(null);
      return;
    }

    let cancelled = false;
    setAssetUrl(null);
    setAssetUrlError(null);

    void getAssetUrl(asset)
      .then((url) => {
        if (!cancelled) setAssetUrl(url);
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          setAssetUrlError(error instanceof Error ? error.message : "Could not get an asset URL.");
        }
      });

    return () => {
      cancelled = true;
    };
  }, [asset.id, asset.kind, asset.status, open]);

  return (
    <Dialog onOpenChange={onOpenChange} open={open}>
      <DialogContent
        className={cn("flex max-h-[90vh] flex-col overflow-hidden sm:max-w-150", baseClassName)}
      >
        <DialogHeader>
          <DialogTitle className="truncate">{asset.fileName}</DialogTitle>
          <DialogDescription>
            {formatBytes(asset.sizeBytes)}
            {asset.durationSeconds !== null ? ` · ${formatDuration(asset.durationSeconds)}` : null}
          </DialogDescription>
        </DialogHeader>

        <div className="bg-muted flex min-h-0 flex-1 items-center justify-center overflow-hidden rounded-lg">
          {renderContent(asset, assetUrl, assetUrlError)}
        </div>

        {asset.status === "failed" ? (
          <div className="bg-destructive/10 text-destructive flex items-start gap-2 rounded-md p-3 text-sm">
            <AlertCircle className="mt-0.5 size-4 shrink-0" />
            <div>
              <p className="font-medium">Media processing failed</p>
              <p>{asset.error ?? "An unexpected error occurred."}</p>
            </div>
          </div>
        ) : null}

        <DialogFooter>
          {asset.status === "failed" && onRetry ? (
            <Button variant="outline" onClick={() => onRetry(asset)}>
              <RefreshCw className="mr-2 size-4" />
              Retry
            </Button>
          ) : null}

          {asset.status === "ready" && assetUrl ? (
            <Button asChild>
              <a href={assetUrl} download={asset.fileName}>
                <Download className="mr-2 size-4" />
                Download
              </a>
            </Button>
          ) : null}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

const renderContent = (
  asset: MediaAsset,
  assetUrl: string | null,
  assetUrlError: string | null,
) => {
  if (asset.status === "failed") {
    return (
      <div className="flex flex-col items-center gap-2 p-6 text-center">
        <AlertCircle className="text-destructive size-10" />
        <p className="text-sm font-medium">Unable to load media</p>
        <p className="text-muted-foreground text-xs">{asset.error ?? "Something went wrong."}</p>
      </div>
    );
  }

  if (asset.status !== "ready") {
    return (
      <div className="flex flex-col items-center gap-3 p-6 text-center">
        <LoaderCircle className="text-muted-foreground size-8 animate-spin" />
        <p className="text-sm font-medium">
          {asset.status === "processing"
            ? "Processing video..."
            : asset.status === "uploaded"
              ? "Upload complete. Preparing media..."
              : "Waiting for upload..."}
        </p>
        <p className="text-muted-foreground text-xs">This may take a moment.</p>
      </div>
    );
  }

  if (asset.kind === "image") {
    if (assetUrlError) {
      return (
        <div className="flex flex-col items-center gap-2 p-6 text-center">
          <AlertCircle className="text-destructive size-8" />
          <p className="text-sm font-medium">Unable to load media</p>
          <p className="text-muted-foreground text-xs">{assetUrlError}</p>
        </div>
      );
    }

    if (!assetUrl) {
      return (
        <div className="flex flex-col items-center gap-3 p-6 text-center">
          <LoaderCircle className="text-muted-foreground size-8 animate-spin" />
          <p className="text-sm font-medium">Preparing a secure link...</p>
        </div>
      );
    }

    return (
      <img src={assetUrl} alt={asset.fileName} className="max-h-full max-w-full object-contain" />
    );
  }

  if (asset.kind === "video") {
    if (!asset.muxPlaybackId) {
      return (
        <div className="flex flex-col items-center gap-2 p-6 text-center">
          <AlertCircle className="text-muted-foreground size-8" />
          <p className="text-sm">Video playback is unavailable.</p>
        </div>
      );
    }

    return (
      <video
        src={getPlaybackUrl(asset.muxPlaybackId)}
        controls
        playsInline
        preload="metadata"
        className="h-full w-full object-contain"
      >
        Your browser does not support video playback.
      </video>
    );
  }

  if (assetUrlError) {
    return (
      <div className="flex flex-col items-center gap-2 p-6 text-center">
        <AlertCircle className="text-destructive size-8" />
        <p className="text-sm font-medium">Unable to load media</p>
        <p className="text-muted-foreground text-xs">{assetUrlError}</p>
      </div>
    );
  }

  if (!assetUrl) {
    return (
      <div className="flex flex-col items-center gap-3 p-6 text-center">
        <LoaderCircle className="text-muted-foreground size-8 animate-spin" />
        <p className="text-sm font-medium">Preparing a secure link...</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center gap-3 p-8 text-center">
      <File className="text-muted-foreground size-12" />
      <p className="text-sm font-medium">{asset.fileName}</p>
      <p className="text-muted-foreground text-xs">{asset.contentType}</p>
      <Button asChild variant="outline">
        <a href={assetUrl} target="_blank" rel="noopener noreferrer">
          <Eye className="mr-2 size-4" />
          Open file
        </a>
      </Button>
    </div>
  );
};
