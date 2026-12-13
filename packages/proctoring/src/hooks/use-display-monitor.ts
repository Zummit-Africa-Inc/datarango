"use client";

import { useCallback, useEffect, useState } from "react";

import type { DisplayMonitorState } from "../types";

interface ExtendedScreen extends Screen {
  isExtended?: boolean;
}

interface ScreenDetailsLike extends EventTarget {
  screens: Screen[];
}

interface DisplayWindow extends Window {
  getScreenDetails?: () => Promise<ScreenDetailsLike>;
}

export type DisplayMonitorError =
  "enumerationUnsupported" | "permissionDenied" | "enumerationFailed";

const initialState: DisplayMonitorState = {
  isExtended: null,
  displayCount: null,
  hasMultipleDisplays: null,
  lastChangedAt: null,
  supportsDisplayEnumeration: false,
};

const readExtendedStatus = (): boolean | null => {
  const value = (window.screen as ExtendedScreen).isExtended;
  return typeof value === "boolean" ? value : null;
};

export function useDisplayMonitor() {
  const [state, setState] = useState(initialState);
  const [error, setError] = useState<DisplayMonitorError | null>(null);
  const [screenDetails, setScreenDetails] = useState<ScreenDetailsLike | null>(null);

  useEffect(() => {
    const extended = readExtendedStatus();
    const supportsEnumeration = typeof (window as DisplayWindow).getScreenDetails === "function";
    setState((current) => ({
      ...current,
      isExtended: extended,
      displayCount: extended === false ? 1 : current.displayCount,
      hasMultipleDisplays: extended,
      supportsDisplayEnumeration: supportsEnumeration,
    }));
  }, []);

  useEffect(() => {
    if (!screenDetails) return;
    const updateDisplays = () => {
      const count = screenDetails.screens.length;
      setState((current) => ({
        ...current,
        isExtended: count > 1,
        displayCount: count,
        hasMultipleDisplays: count > 1,
        lastChangedAt: current.displayCount === count ? current.lastChangedAt : Date.now(),
      }));
    };
    screenDetails.addEventListener("screenschange", updateDisplays);
    return () => screenDetails.removeEventListener("screenschange", updateDisplays);
  }, [screenDetails]);

  const enumerateDisplays = useCallback(async () => {
    const displayWindow = window as DisplayWindow;
    const getScreenDetails = displayWindow.getScreenDetails;
    if (!getScreenDetails) {
      setState((current) => ({
        ...current,
        isExtended: readExtendedStatus(),
        supportsDisplayEnumeration: false,
      }));
      setError("enumerationUnsupported");
      return false;
    }

    try {
      const details = await getScreenDetails.call(displayWindow);
      setScreenDetails(details);
      const count = details.screens.length;
      setState((current) => ({
        ...current,
        isExtended: count > 1,
        displayCount: count,
        hasMultipleDisplays: count > 1,
        supportsDisplayEnumeration: true,
        lastChangedAt: current.displayCount === count ? current.lastChangedAt : Date.now(),
      }));
      setError(null);
      return true;
    } catch (requestError) {
      setError(
        requestError instanceof DOMException && requestError.name === "NotAllowedError"
          ? "permissionDenied"
          : "enumerationFailed",
      );
      return false;
    }
  }, []);

  return { ...state, state, error, enumerateDisplays };
}
