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

/** The tab a query string names, or `fallback` when it names none of `tabs`. */
export const readTabParam = <T extends string>(
  search: string,
  tabs: readonly T[],
  fallback: T,
  key = "tab",
): T => {
  const value = new URLSearchParams(search).get(key);
  return value && (tabs as readonly string[]).includes(value) ? (value as T) : fallback;
};

/** `href` with `key` set to `tab`; the default tab leaves the URL clean. */
export const withTabParam = (href: string, tab: string, fallback: string, key = "tab"): string => {
  const url = new URL(href);
  if (tab === fallback) url.searchParams.delete(key);
  else url.searchParams.set(key, tab);
  return url.toString();
};

/** Opens a tab from outside its tab list, e.g. a card that links to the full version. */
export const openTab = (tab: string, key = "tab") => {
  const url = new URL(window.location.href);
  url.searchParams.set(key, tab);
  window.history.replaceState(window.history.state, "", url.toString());
  window.dispatchEvent(new Event(CHANGE));
};

/**
 * A tab kept in the URL (`?tab=invoices`), so a refresh, a shared link or the
 * back button lands on the same tab. The default tab leaves the URL clean.
 *
 * Reads `window.location` rather than `useSearchParams`, which would make every
 * page using it bail out of static rendering without a Suspense boundary.
 * Next keeps its router in step with `history.replaceState`.
 * @param tabs - Every tab value. Pass a module-level constant, not a new array each render.
 * @param fallback - The default tab, shown when the URL names none.
 * @param key - The search param, `tab` unless a page has two tab lists.
 * @returns The open tab and a setter that ignores values outside `tabs`.
 * @example
 * const TABS = ["overview", "invoices"] as const;
 * const [tab, setTab] = useTabParam(TABS, "overview");
 */
export const useTabParam = <T extends string>(
  tabs: readonly T[],
  fallback: T,
  key = "tab",
): [T, (next: string) => void] => {
  const read = useCallback(
    (): T => readTabParam(window.location.search, tabs, fallback, key),
    [tabs, fallback, key],
  );

  const tab = useSyncExternalStore(subscribe, read, () => fallback);

  const setTab = useCallback(
    (next: string) => {
      if (!(tabs as readonly string[]).includes(next)) return;
      window.history.replaceState(
        window.history.state,
        "",
        withTabParam(window.location.href, next, fallback, key),
      );
      window.dispatchEvent(new Event(CHANGE));
    },
    [tabs, fallback, key],
  );

  return [tab, setTab];
};
