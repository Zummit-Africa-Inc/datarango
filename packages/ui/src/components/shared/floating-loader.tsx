"use client";

import { CheckCheck, CircleX, Loader, Maximize2, Minimize2, RotateCcw, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { formatDuration } from "date-fns";

import { ProgressBar } from "./progress";
import { Button } from "../ui";
import { cn } from "../../lib";
import { Popover, PopoverContent, PopoverTrigger } from "../ui";

type FloatingLoaderStatus = "failed" | "processing" | "uploading" | "uploaded";

interface FloatingLoaderProps {
  estimatedTimeRemainingInSeconds: number;
  fileName: string;
  id: string;
  idempotencyKey: string;
  isOpen: boolean;
  progress: number;
  sizeInBytes: number;
  status: FloatingLoaderStatus;
  autoClose?: (() => void) | boolean;
  error?: string;
  onCancel?: (id: string) => void;
  onOpenChange?: () => void;
  onRetry?: (id: string, idempotencyKey: string) => void;
}

export const FloatingLoaderGroup = ({
  uploads,
  onCancelAll,
}: {
  uploads: FloatingLoaderProps[];
  onCancelAll?: () => void;
}) => {
  const [isExpanded, setIsExpanded] = useState(false);
  const t = useTranslations("studio.media");

  const cumulativeProress = useMemo(() => {
    return uploads.reduce((total, upload) => total + upload.progress, 0);
  }, []);

  const handleIsExpanded = () => setIsExpanded((isExpanded) => !isExpanded);

  return (
    <div className={cn("group fixed right-4 bottom-4 z-40! flex flex-col")}>
      <div className="space-y-4">
        <div className="group w-full space-y-2">
          <p className="text-sm">{t("floatingLoaderTitle", { files: uploads.length })}</p>
          {!isExpanded && (
            <div className="group-hover: flex items-center justify-between">
              <ProgressBar value={cumulativeProress} />
              <div className="flex items-center gap-2">
                <Button onClick={onCancelAll} size="icon-sm" variant="destructive">
                  <X />
                </Button>
                <Button onClick={handleIsExpanded} size="icon-sm" variant="ghost">
                  {isExpanded ? <Minimize2 /> : <Maximize2 />}
                </Button>
              </div>
            </div>
          )}
        </div>
        {isExpanded && (
          <div className="space-y-1 divide-x">
            {uploads.map((upload, index) => (
              <FloatingLoaderItem index={index} key={upload.id} upload={upload} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

const FloatingLoaderItem = ({ upload }: { index: number; upload: FloatingLoaderProps }) => {
  // Work in progress: not rendered yet.
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const renderOptions = (status: FloatingLoaderStatus) => {
    return [
      <Button
        onClick={() => upload.onRetry?.(upload.id, upload.idempotencyKey)}
        size="icon-sm"
        variant="ghost"
      >
        <RotateCcw />
      </Button>,
      <Button onClick={() => upload.onCancel?.(upload.id)} size="icon-sm" variant="destructive">
        <X />
      </Button>,
    ];
  };

  return (
    <div className="justify-betwween flex items-center">
      <div className="space-y-0.5">
        <div className="flex items-center gap-2">
          <StatusIcon status={upload.status} />
          <p className="text-xs font-medium">{upload.fileName}</p>
        </div>
        <ProgressBar value={upload.progress} />
      </div>
      <div className="">
        <div className="flex items-center gap-4">
          <p className="text-muted-foreground text-xs">
            {formatDuration({ seconds: upload.estimatedTimeRemainingInSeconds })}
          </p>
          <Popover>
            <PopoverTrigger></PopoverTrigger>
            <PopoverContent></PopoverContent>
          </Popover>
        </div>
      </div>
    </div>
  );
};

const StatusIcon = ({ status }: { status: FloatingLoaderStatus }) => {
  if (status === "processing" || status === "uploading") {
    return <Loader className="size-3 animate-spin text-yellow-500" />;
  }

  if (status === "failed") {
    return <CircleX className="size-3 text-red-500" />;
  }

  return <CheckCheck className="size-3 text-green-500" />;
};
