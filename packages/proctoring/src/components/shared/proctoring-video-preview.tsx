"use client";

import { useTranslations } from "next-intl";
import { useEffect, useRef } from "react";
import { VideoOff } from "lucide-react";

export interface ProctoringVideoPreviewProps {
  stream: MediaStream | null;
  enabled?: boolean;
}

export function ProctoringVideoPreview({ stream, enabled = true }: ProctoringVideoPreviewProps) {
  const t = useTranslations("proctoring");
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    if (videoRef.current) videoRef.current.srcObject = stream;
  }, [stream]);

  return (
    <div className="bg-muted relative aspect-video overflow-hidden rounded-lg border">
      {enabled && stream ? (
        <video
          ref={videoRef}
          autoPlay
          muted
          playsInline
          aria-label={t("videoPreview")}
          className="size-full object-cover"
        />
      ) : (
        <div className="text-muted-foreground absolute inset-0 flex flex-col items-center justify-center gap-2">
          <VideoOff aria-hidden="true" className="size-8" />
          <span className="text-sm">{t("cameraPaused")}</span>
        </div>
      )}
      <span className="bg-background/80 absolute start-3 bottom-3 rounded px-2 py-1 text-xs backdrop-blur">
        {t("videoPreview")}
      </span>
    </div>
  );
}
