"use client";

// Work in progress: useDownload is a stub. Remove this once it is implemented.
/* eslint-disable @typescript-eslint/no-unused-vars */

import { useCallback, useEffect, useRef, useState } from "react";

import { Maybe } from "../types";

type DownloadStatus = "idle" | "downloading" | "completed" | "cancelled" | "error";

interface DownloadOptions {
  url: string;
  filename?: string;
  headers?: HeadersInit;
  credentials?: RequestCredentials;
}

interface DownloadState {
  status: DownloadStatus;
  progress: number;
  loaded: number;
  total: number | null;
  filename: string | null;
  error: Error | null;
}

interface UseDownloadReturn extends DownloadState {
  isDownloading: boolean;
  isCompleted: boolean;
  isCancelled: boolean;
  hasError: boolean;
  startDownload: (options: DownloadOptions) => Promise<void>;
  cancelDownload: () => void;
}

const INITIAL_STATE: DownloadState = {
  status: "idle",
  progress: 0,
  loaded: 0,
  total: null,
  filename: null,
  error: null,
};

const getFilename = (response: Response, fallback?: string) => {
  const disposition = response.headers.get("content-disposition");

  if (disposition) {
    const utf8Match = disposition.match(/filename\*=UTF-8''([^;]+)/i);
    const regularMatch = disposition.match(/filename="?([^";]+)"?/i);

    const filename = utf8Match?.[1] ?? regularMatch?.[1];

    if (filename) {
      try {
        return decodeURIComponent(filename);
      } catch {
        return filename;
      }
    }
  }

  return fallback ?? "download";
};

export const useDownload = (): UseDownloadReturn => {
  const [state, setState] = useState<DownloadState>(INITIAL_STATE);

  const controller = useRef<Maybe<AbortController>>(null);
  const mounted = useRef(false);

  const cancelDownload = useCallback(() => {}, []);

  const startDownload = useCallback(
    async ({ url, filename, headers, credentials }: DownloadOptions) => {},
    [],
  );

  return {
    ...state,
    isDownloading: state.status === "downloading",
    isCompleted: state.status === "completed",
    isCancelled: state.status === "cancelled",
    hasError: state.status === "error",
    startDownload,
    cancelDownload,
  };
};
