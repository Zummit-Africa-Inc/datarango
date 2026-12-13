"use client";

import { useCallback, useEffect, useState } from "react";

export function useFullscreen() {
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isSupported, setIsSupported] = useState(false);

  useEffect(() => {
    const updateFullscreen = () => setIsFullscreen(document.fullscreenElement !== null);
    setIsSupported(
      document.fullscreenEnabled &&
        typeof document.documentElement.requestFullscreen === "function",
    );
    updateFullscreen();
    document.addEventListener("fullscreenchange", updateFullscreen);
    return () => document.removeEventListener("fullscreenchange", updateFullscreen);
  }, []);

  const enterFullscreen = useCallback(async () => {
    const request = document.documentElement.requestFullscreen;
    if (!document.fullscreenEnabled || typeof request !== "function") {
      throw new Error("Fullscreen is not supported by this browser.");
    }
    if (document.fullscreenElement) return;
    await request.call(document.documentElement);
  }, []);

  const exitFullscreen = useCallback(async () => {
    if (!document.fullscreenElement) return;
    if (typeof document.exitFullscreen !== "function") {
      throw new Error("Fullscreen cannot be exited by this browser.");
    }
    await document.exitFullscreen();
  }, []);

  return { isFullscreen, isSupported, enterFullscreen, exitFullscreen };
}
