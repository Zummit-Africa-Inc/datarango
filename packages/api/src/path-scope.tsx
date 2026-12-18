"use client";

import { createContext, useContext, useMemo, type ReactNode } from "react";

import type { ApiClient } from "./client";
import { getApi } from "./configure";

const PathScopeContext = createContext<string>("");

/**
 * Sends every gateway call made beneath it through a path prefix.
 *
 * Admin wraps platform-course editing and the shared media library in
 * `<ApiPathScope prefix="/staff/platform">`, so the same course builder and
 * media components studio and console use act as Datarango's platform owner
 * there. Query keys carry the prefix, so the two never share cache.
 */
export const ApiPathScope = ({ prefix, children }: { prefix: string; children: ReactNode }) => (
  <PathScopeContext.Provider value={prefix.replace(/\/$/, "")}>
    {children}
  </PathScopeContext.Provider>
);

/** The prefix set by the nearest {@link ApiPathScope}, or "". */
export const useApiPathScope = (): string => useContext(PathScopeContext);

/** A gateway path under a scope prefix. Absolute URLs are left alone. */
export const scopedPath = (prefix: string, path: string): string =>
  prefix && path.startsWith("/") ? `${prefix}${path}` : path;

/** Binds the client's methods to a scope prefix. */
export const scopedClient = (prefix: string, api: ApiClient = getApi()): ApiClient =>
  prefix
    ? {
        ...api,
        get: (path, options) => api.get(scopedPath(prefix, path), options),
        post: (path, body, options) => api.post(scopedPath(prefix, path), body, options),
        put: (path, body, options) => api.put(scopedPath(prefix, path), body, options),
        patch: (path, body, options) => api.patch(scopedPath(prefix, path), body, options),
        delete: (path, body, options) => api.delete(scopedPath(prefix, path), body, options),
        download: (path, options) => api.download(scopedPath(prefix, path), options),
      }
    : api;

/** The gateway client for calls made outside useApi, honoring the current scope. */
export const useScopedApi = (): ApiClient => {
  const prefix = useApiPathScope();
  return useMemo(() => scopedClient(prefix), [prefix]);
};
