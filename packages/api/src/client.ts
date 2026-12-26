import { uuidv7 } from "./uuid";
import type { QueryParams } from "./types";

/** RFC 7807 problem+json body returned by the gateway on errors. */
export interface Problem {
  type: string;
  title: string;
  status: number;
  detail?: string;
  errors?: Record<string, string[]>;
}

/** Typed error thrown by the client for non-2xx gateway responses. */
export class ApiError extends Error {
  constructor(readonly problem: Problem) {
    super(problem.detail ?? problem.title);
    this.name = "ApiError";
  }

  get status(): number {
    return this.problem.status;
  }

  /**
   * The service's error code (`billing.no_provider`), which the gateway sends as
   * the problem's `type`. Branch on this, never on the message.
   */
  get code(): string {
    return this.problem.type;
  }

  /** Field-level validation errors for form surfaces (RFC 7807 `errors`). */
  get fieldErrors(): Record<string, string[]> {
    return this.problem.errors ?? {};
  }
}

export interface RequestOptions {
  params?: QueryParams;
  signal?: AbortSignal;
  /**
   * Let the request outlive the page (`fetch` keepalive), for a save sent while
   * the tab unloads. Browsers cap keepalive bodies at 64 KiB in total.
   */
  keepalive?: boolean;
  /**
   * Act as the person even while an organization is active: no `X-Org-Id` is
   * sent. For what a person owns at an endpoint that otherwise answers for the
   * organization, such as their own subscription.
   */
  personal?: boolean;
}

export interface ClientConfig {
  baseUrl: string;
  /** Access token provider — memory-held token from @datarango/auth. */
  getAccessToken?: () => string | null;
  /** Active org context — injected as X-Org-Id when present. */
  getOrgId?: () => string | null;
  /**
   * Called once on a 401 to attempt a silent refresh. Return true to retry
   * the request (same idempotency key); false falls through to expiry.
   */
  onUnauthorized?: () => Promise<boolean>;
  /** Called when a 401 survives the refresh attempt — the session boundary. */
  onSessionExpired?: () => void;
}

const buildUrl = (baseUrl: string, path: string, params?: QueryParams): string => {
  if (!params) return `${baseUrl}${path}`;
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== null && value !== undefined && value !== "") query.set(key, String(value));
  }
  const qs = query.toString();
  return qs ? `${baseUrl}${path}${path.includes("?") ? "&" : "?"}${qs}` : `${baseUrl}${path}`;
};

/**
 * The only HTTP surface allowed to talk to the gateway (FRONTEND-HANDOFF §3).
 * Conventions baked in: X-Org-Id injection, UUIDv7 Idempotency-Key on
 * mutations (stable across the refresh retry), problem+json → ApiError,
 * 401 → silent refresh → retry once → session boundary.
 *
 * @example
 * const api = createClient({ baseUrl, getAccessToken: tokenStore.get });
 * const course = await api.get<CourseDetail>(`/courses/${slug}`);
 */
export const createClient = ({
  baseUrl,
  getAccessToken,
  getOrgId,
  onUnauthorized,
  onSessionExpired,
}: ClientConfig) => {
  const send = async (
    method: string,
    path: string,
    body?: unknown,
    options?: RequestOptions,
  ): Promise<Response> => {
    const idempotencyKey = method === "GET" ? null : uuidv7();

    const execute = async (retried: boolean): Promise<Response> => {
      // ngrok-skip-browser-warning: when the API is reached through an ngrok
      // tunnel (free plan), ngrok answers browser requests with a warning page
      // unless this header is sent. Ignored everywhere else.
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
        "ngrok-skip-browser-warning": "1",
      };
      const token = getAccessToken?.();
      if (token) headers.Authorization = `Bearer ${token}`;
      const orgId = options?.personal ? null : getOrgId?.();
      if (orgId) headers["X-Org-Id"] = orgId;
      if (idempotencyKey) headers["Idempotency-Key"] = idempotencyKey;

      const res = await fetch(buildUrl(baseUrl, path, options?.params), {
        method,
        headers,
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: options?.signal,
        keepalive: options?.keepalive,
        // Never answer from the HTTP cache. Callers cache in React Query; a
        // response without Cache-Control (Jupyter's contents API, for one) is
        // otherwise heuristically fresh, and a reload showed a notebook as it
        // was minutes ago.
        cache: "no-store",
      });

      if (res.status === 401) {
        if (!retried && onUnauthorized) {
          const refreshed = await onUnauthorized().catch(() => false);
          if (refreshed) return execute(true);
        }
        onSessionExpired?.();
      }

      if (!res.ok) {
        const problem = (await res.json().catch(() => null)) as Problem | null;
        throw new ApiError(
          problem ?? { type: "about:blank", title: res.statusText, status: res.status },
        );
      }
      return res;
    };

    return execute(false);
  };

  const request = async <T>(
    method: string,
    path: string,
    body?: unknown,
    options?: RequestOptions,
  ): Promise<T> => {
    const res = await send(method, path, body, options);
    return res.status === 204 ? (undefined as T) : ((await res.json()) as T);
  };

  /** A file the gateway sends back (a CSV export), with the name it suggests. */
  const download = async (
    path: string,
    options?: RequestOptions,
  ): Promise<{ blob: Blob; filename: string | null }> => {
    const res = await send("GET", path, undefined, options);
    const disposition = res.headers.get("Content-Disposition") ?? "";
    const match = /filename\*?=(?:UTF-8'')?"?([^";]+)"?/i.exec(disposition);
    return {
      blob: await res.blob(),
      filename: match?.[1] ? decodeURIComponent(match[1]) : null,
    };
  };

  /**
   * POST that answers with a Server-Sent Events stream (the study helper).
   * Same headers, idempotency and refresh as every other call; a refusal
   * before the stream starts throws {@link ApiError}. Each event is handed to
   * `onEvent` as it arrives.
   */
  const stream = async (
    path: string,
    body: unknown,
    onEvent: (event: string, data: unknown) => void,
    options?: RequestOptions,
  ): Promise<void> => {
    const res = await send("POST", path, body, options);
    const reader = res.body?.getReader();
    if (!reader) return;
    const decoder = new TextDecoder();
    let buffer = "";
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      let end = buffer.indexOf("\n\n");
      while (end !== -1) {
        const block = buffer.slice(0, end);
        buffer = buffer.slice(end + 2);
        let name = "message";
        let data = "";
        for (const line of block.split("\n")) {
          if (line.startsWith("event:")) name = line.slice(6).trim();
          else if (line.startsWith("data:")) data += line.slice(5).trim();
        }
        if (data) {
          let parsed: unknown = data;
          try {
            parsed = JSON.parse(data);
          } catch {
            // Not JSON: hand over the raw text.
          }
          onEvent(name, parsed);
        }
        end = buffer.indexOf("\n\n");
      }
    }
  };

  return {
    /**
     * The gateway origin this client talks to.
     *
     * Exposed so the socket transport in this same package can derive its `ws://`
     * URL from exactly the origin the REST calls use, rather than re-reading an
     * env var and drifting from it. Nothing outside `@datarango/api` should need
     * this — §3 keeps the gateway behind this package.
     */
    baseUrl,
    get: <T>(path: string, options?: RequestOptions) => request<T>("GET", path, undefined, options),
    download,
    stream,
    post: <T>(path: string, body?: unknown, options?: RequestOptions) =>
      request<T>("POST", path, body, options),
    put: <T>(path: string, body?: unknown, options?: RequestOptions) =>
      request<T>("PUT", path, body, options),
    patch: <T>(path: string, body?: unknown, options?: RequestOptions) =>
      request<T>("PATCH", path, body, options),
    delete: <T>(path: string, body?: unknown, options?: RequestOptions) =>
      request<T>("DELETE", path, body, options),
  };
};

export type ApiClient = ReturnType<typeof createClient>;
