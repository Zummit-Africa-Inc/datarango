"use client";

import { toast } from "sonner";
import {
  keepPreviousData,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
  type QueryKey,
} from "@tanstack/react-query";

import type { CursorPage, QueryParams } from "./types";
import { useOrgScope } from "./provider";
import { getApi } from "./configure";
import { scopedClient, useApiPathScope } from "./path-scope";
import { ApiError } from "./client";

const scopeKey = (key: QueryKey, orgId: string | null, orgScoped: boolean, via = ""): QueryKey => {
  const scoped = orgScoped && orgId ? [...key, { org: orgId }] : [...key];
  // A path scope (admin acting as the platform) is a different resource.
  return via ? [...scoped, { via }] : scoped;
};

const errorMessage = (error: Error): string =>
  error instanceof ApiError ? error.message : "Something went wrong";

interface QueryOptions<TData> {
  params?: QueryParams;
  enabled?: boolean;
  staleTime?: number;
  /**
   * Poll interval in ms, or a function of the latest data returning one.
   *
   * The function form is for "poll until the data says stop" — a list holding
   * work that finishes elsewhere (a transcode, a job) has no client-side event
   * to hang off, and polling it forever once everything has settled is a
   * request per interval per open tab that can never change anything. Return
   * `undefined` to stop.
   *
   * It takes the data rather than TanStack's `Query` object deliberately: what
   * a caller wants to inspect is what came back, and threading the query
   * generic through every call site buys nothing.
   */
  refetchInterval?: number | ((data: TData | undefined) => number | false | undefined);
  /**
   * Whether the active org context is appended to the query key (default
   * true) — org switches must never serve cross-tenant cache (§3).
   */
  orgScoped?: boolean;
  /** Ask as the person, whatever organization is active; not org-scoped either. */
  personal?: boolean;
  /**
   * Keep showing the last result while the next one loads (a list whose
   * search, sort or page just changed), so the table and its search box stay
   * on screen instead of falling back to a loading state.
   */
  keepPrevious?: boolean;
}

/**
 * Fetches one resource from the gateway.
 *
 * @param key - Query key namespaced by module, e.g. ["course", slug].
 * @param path - Gateway path.
 * @param options - Params, enabled, staleTime, refetchInterval, orgScoped.
 * @example const { data } = useApi.query<CourseDetail>(["course", slug], `/courses/${slug}`);
 */
const useApiQuery = <TData>(key: QueryKey, path: string, options: QueryOptions<TData> = {}) => {
  const orgId = useOrgScope();
  const via = useApiPathScope();
  const { refetchInterval } = options;

  return useQuery<TData, ApiError>({
    queryKey: scopeKey(key, orgId, !options.personal && (options.orgScoped ?? true), via),
    queryFn: ({ signal }) =>
      scopedClient(via, getApi()).get<TData>(path, {
        params: options.params,
        signal,
        personal: options.personal,
      }),
    enabled: options.enabled,
    staleTime: options.staleTime,
    placeholderData: options.keepPrevious ? keepPreviousData : undefined,
    refetchInterval:
      typeof refetchInterval === "function"
        ? (query) => refetchInterval(query.state.data)
        : refetchInterval,
  });
};

type MutationMethod = "POST" | "PUT" | "PATCH" | "DELETE";

interface MutationOptions<TVariables, TData> {
  /** HTTP method (default POST). */
  method?: MutationMethod;
  /** Act as the person, whatever organization is active. */
  personal?: boolean;
  /** Query keys to invalidate on success — prefix-matched, so unscoped keys hit all org scopes. */
  invalidates?: QueryKey[] | ((data: TData) => QueryKey[]);
  /** success: shown on success (silent by default); error: false silences the default error toast. */
  toast?: { success?: string; error?: string | false };
  /** Optimistic cache update; rolled back to the snapshot on error. Money and grading are never optimistic. */
  optimistic?: {
    key: QueryKey;
    update: (current: unknown, variables: TVariables) => unknown;
  };
  onSuccess?: (data: TData, variables: TVariables) => void;
  onError?: (error: ApiError, variables: TVariables) => void;
}

/**
 * Mutates a gateway resource. Idempotency keys, org headers and the 401
 * refresh-retry come from the client; this layer adds cache invalidation,
 * optimistic updates and toasts.
 *
 * @param path - Gateway path, or a function of the variables for entity paths.
 * @param options - Method, invalidates, toast, optimistic, callbacks.
 * @example
 * const assign = useApi.mutation<AssignRequest, AssignResult>("/org/assignments", {
 *   invalidates: [["org-assignments"], ["org-usage"]],
 * });
 */
const useApiMutation = <TVariables = void, TData = unknown>(
  path: string | ((variables: TVariables) => string),
  options: MutationOptions<TVariables, TData> = {},
) => {
  const queryClient = useQueryClient();
  const orgId = useOrgScope();
  const via = useApiPathScope();
  const method = options.method ?? "POST";

  return useMutation<TData, ApiError, TVariables, { snapshot: unknown }>({
    mutationFn: (variables) => {
      const target = typeof path === "function" ? path(variables) : path;
      const body = variables === undefined ? undefined : variables;
      const api = scopedClient(via, getApi());
      const request = { personal: options.personal };
      switch (method) {
        case "POST":
          return api.post<TData>(target, body, request);
        case "PUT":
          return api.put<TData>(target, body, request);
        case "PATCH":
          return api.patch<TData>(target, body, request);
        case "DELETE":
          return api.delete<TData>(target, body, request);
      }
    },
    onMutate: async (variables) => {
      if (!options.optimistic) return { snapshot: undefined };
      const key = scopeKey(options.optimistic.key, orgId, true, via);
      await queryClient.cancelQueries({ queryKey: key });
      const snapshot = queryClient.getQueryData(key);
      queryClient.setQueryData(key, (current: unknown) =>
        options.optimistic!.update(current, variables),
      );
      return { snapshot };
    },
    onError: (error, variables, context) => {
      if (options.optimistic && context) {
        queryClient.setQueryData(
          scopeKey(options.optimistic.key, orgId, true, via),
          context.snapshot,
        );
      }
      if (options.toast?.error !== false) {
        toast.error(options.toast?.error ?? errorMessage(error));
      }
      options.onError?.(error, variables);
    },
    onSuccess: (data, variables) => {
      if (options.toast?.success) toast.success(options.toast.success);
      const keys =
        typeof options.invalidates === "function"
          ? options.invalidates(data)
          : (options.invalidates ?? []);
      keys.forEach((key) => queryClient.invalidateQueries({ queryKey: key }));
      options.onSuccess?.(data, variables);
    },
  });
};

interface PaginatedOptions {
  params?: QueryParams;
  enabled?: boolean;
  staleTime?: number;
  /** Page size sent as `limit` (default 20). */
  limit?: number;
  orgScoped?: boolean;
}

/**
 * Cursor-paginated list per the gateway convention (`?cursor=&limit=`).
 * Returns the flattened items alongside the infinite-query controls.
 *
 * @param key - Query key namespaced by module.
 * @param path - Gateway path returning a CursorPage.
 * @example
 * const { items, fetchNextPage, hasNextPage } = useApi.paginated<OrgMember>(
 *   ["org-members"], "/org/members",
 * );
 */
const useApiPaginated = <TItem>(key: QueryKey, path: string, options: PaginatedOptions = {}) => {
  const orgId = useOrgScope();
  const via = useApiPathScope();

  const result = useInfiniteQuery<CursorPage<TItem>, ApiError>({
    queryKey: scopeKey(key, orgId, options.orgScoped ?? true, via),
    initialPageParam: null,
    queryFn: ({ pageParam, signal }) =>
      scopedClient(via, getApi()).get<CursorPage<TItem>>(path, {
        params: {
          ...options.params,
          cursor: (pageParam as string | null) ?? undefined,
          limit: options.limit ?? 20,
        },
        signal,
      }),
    getNextPageParam: (lastPage) => lastPage.nextCursor,
    enabled: options.enabled,
    staleTime: options.staleTime,
  });

  return { ...result, items: result.data?.pages.flatMap((page) => page.items) ?? [] };
};

/**
 * The unified gateway hook (FRONTEND-HANDOFF §3): one API for queries,
 * cursor-paginated queries and mutations, with org-scoped cache keys.
 */
export const useApi = {
  query: useApiQuery,
  mutation: useApiMutation,
  paginated: useApiPaginated,
};

export { useApiMutation, useApiPaginated, useApiQuery };
