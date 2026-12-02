"use client";

import { useCallback, useSyncExternalStore } from "react";

const CHANGE = "datarango:search-params";

const subscribe = (onChange: () => void) => {
  window.addEventListener("popstate", onChange);
  window.addEventListener(CHANGE, onChange);
  return () => {
    window.removeEventListener("popstate", onChange);
    window.removeEventListener(CHANGE, onChange);
  };
};

/**
 * A tab kept in the URL (`?tab=invoices`), so a refresh, a shared link or the
 * back button lands on the same tab. The default tab leaves the URL clean.
 *
 * Reads `window.location` rather than `useSearchParams`, which would make every
 * page using it bail out of static rendering without a Suspense boundary.
 * Next keeps its router in step with `history.replaceState`.
 */
export const useTabParam = <T extends string>(
  tabs: readonly T[],
  fallback: T,
  key = "tab",
): [T, (next: string) => void] => {
  const read = useCallback((): T => {
    const value = new URLSearchParams(window.location.search).get(key);
    return value && (tabs as readonly string[]).includes(value) ? (value as T) : fallback;
  }, [tabs, fallback, key]);

  const tab = useSyncExternalStore(subscribe, read, () => fallback);

  const setTab = useCallback(
    (next: string) => {
      if (!(tabs as readonly string[]).includes(next)) return;
      const url = new URL(window.location.href);
      if (next === fallback) url.searchParams.delete(key);
      else url.searchParams.set(key, next);
      window.history.replaceState(window.history.state, "", url);
      window.dispatchEvent(new Event(CHANGE));
    },
    [tabs, fallback, key],
  );

  return [tab, setTab];
};
