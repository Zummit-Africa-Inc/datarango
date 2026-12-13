"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import type { ProctoringClientEventType, ScreenMonitorState } from "../types";

export interface UseScreenMonitorOptions {
  enabled?: boolean;
  screenStream?: MediaStream | null;
  onEvent?: (type: ProctoringClientEventType) => void;
}

const initialState: ScreenMonitorState = {
  isFullscreen: false,
  isFocused: true,
  isVisible: true,
  isScreenSharing: false,
  lastFocusChange: null,
  lastFullscreenChange: null,
  tabSwitchCount: 0,
  fullscreenExitCount: 0,
};

export function useScreenMonitor({
  enabled = true,
  screenStream = null,
  onEvent,
}: UseScreenMonitorOptions = {}) {
  const [state, setState] = useState(initialState);
  const onEventRef = useRef(onEvent);
  const visibleRef = useRef<boolean | null>(null);
  const focusedRef = useRef<boolean | null>(null);
  const fullscreenRef = useRef<boolean | null>(null);
  const sharingRef = useRef(false);

  useEffect(() => {
    onEventRef.current = onEvent;
  }, [onEvent]);

  const emit = useCallback((type: ProctoringClientEventType) => {
    onEventRef.current?.(type);
  }, []);

  useEffect(() => {
    if (!enabled) return;

    const initialVisible = document.visibilityState === "visible";
    const initialFocused = document.hasFocus();
    const initialFullscreen = document.fullscreenElement !== null;
    visibleRef.current = initialVisible;
    focusedRef.current = initialFocused;
    fullscreenRef.current = initialFullscreen;

    setState((current) => ({
      ...current,
      isVisible: initialVisible,
      isFocused: initialFocused,
      isFullscreen: initialFullscreen,
    }));

    const updateVisibility = () => {
      const visible = document.visibilityState === "visible";
      if (visibleRef.current === visible) return;
      visibleRef.current = visible;
      setState((current) => ({
        ...current,
        isVisible: visible,
        lastFocusChange: Date.now(),
        tabSwitchCount: current.tabSwitchCount + (visible ? 0 : 1),
      }));
      emit(visible ? "tab_visible" : "tab_hidden");
    };

    const updateFocus = (focused: boolean) => {
      if (focusedRef.current === focused) return;
      focusedRef.current = focused;
      setState((current) => ({ ...current, isFocused: focused, lastFocusChange: Date.now() }));
      emit(focused ? "window_focused" : "window_blurred");
    };

    const updateFullscreen = () => {
      const fullscreen = document.fullscreenElement !== null;
      const previous = fullscreenRef.current;
      if (previous === fullscreen) return;
      fullscreenRef.current = fullscreen;
      setState((current) => ({
        ...current,
        isFullscreen: fullscreen,
        lastFullscreenChange: Date.now(),
        fullscreenExitCount: current.fullscreenExitCount + (previous && !fullscreen ? 1 : 0),
      }));
      emit(fullscreen ? "fullscreen_entered" : "fullscreen_exited");
    };

    const updateScreenSharing = () => {
      const sharing = Boolean(
        screenStream?.getVideoTracks().some((track) => track.readyState === "live"),
      );
      if (sharingRef.current === sharing) return;
      sharingRef.current = sharing;
      setState((current) => ({ ...current, isScreenSharing: sharing }));
      emit(sharing ? "screen_share_started" : "screen_share_stopped");
    };
    const handleFocus = () => updateFocus(true);
    const handleBlur = () => updateFocus(false);

    const tracks = screenStream?.getVideoTracks() ?? [];
    tracks.forEach((track) => track.addEventListener("ended", updateScreenSharing));
    document.addEventListener("visibilitychange", updateVisibility);
    document.addEventListener("fullscreenchange", updateFullscreen);
    window.addEventListener("focus", handleFocus);
    window.addEventListener("blur", handleBlur);
    updateScreenSharing();

    return () => {
      tracks.forEach((track) => track.removeEventListener("ended", updateScreenSharing));
      document.removeEventListener("visibilitychange", updateVisibility);
      document.removeEventListener("fullscreenchange", updateFullscreen);
      window.removeEventListener("focus", handleFocus);
      window.removeEventListener("blur", handleBlur);
    };
  }, [emit, enabled, screenStream]);

  return state;
}
