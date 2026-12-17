import { tokenStore } from "./token";
import { useSessionStore } from "./store";

interface AuthClientConfig {
  /** BFF mount point in the host app (default "/api/auth"). */
  basePath?: string;
  /** The gateway, which holds the accounts sign-in cookie (default NEXT_PUBLIC_API_URL). */
  apiUrl?: string;
}

interface RefreshResponse {
  accessToken: string;
  expiresIn: number;
}

/**
 * Browser-side auth client talking to the app's BFF routes. One in-flight
 * refresh at a time — concurrent 401s share the same promise.
 *
 * @param config - BFF mount point override.
 * @returns signIn / signOut / refresh actions.
 * @example const auth = createAuthClient(); await auth.refresh();
 */
export const createAuthClient = ({
  basePath = "/api/auth",
  apiUrl = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8080",
}: AuthClientConfig = {}) => {
  let refreshing: Promise<string | null> | null = null;

  const refresh = (): Promise<string | null> => {
    refreshing ??= fetch(`${basePath}/refresh`, { method: "POST" })
      .then(async (res) => {
        if (!res.ok) return null;
        const { accessToken, expiresIn } = (await res.json()) as RefreshResponse;
        tokenStore.set(accessToken, expiresIn);
        return accessToken;
      })
      .catch(() => null)
      .finally(() => {
        refreshing = null;
      });
    return refreshing;
  };

  const postWithTimeout = async (url: string, credentials = false): Promise<void> => {
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 5_000);
    try {
      await fetch(url, {
        method: "POST",
        ...(credentials ? { credentials: "include" as const } : {}),
        // Skips ngrok's free-plan browser warning when the API is tunnelled.
        headers: { "ngrok-skip-browser-warning": "1" },
        signal: controller.signal,
      });
    } catch {
      // Local sign-out must still complete if a remote endpoint is unavailable.
    } finally {
      window.clearTimeout(timeout);
    }
  };

  return {
    /** Redirects to the hosted sign-in flow, preserving the return location. */
    signIn: (returnTo?: string): void => {
      const suffix = returnTo ? `?returnTo=${encodeURIComponent(returnTo)}` : "";
      window.location.assign(`${basePath}/signin${suffix}`);
    },
    /** Ends the session everywhere: BFF cookies, memory token, store. */
    /**
     * Ends the app's session and the accounts sign-in behind it. Without the
     * second, the next page that needs a session signs the person straight
     * back in, so "sign out" and "switch account" would do nothing.
     */
    signOut: async (redirectTo = "/"): Promise<void> => {
      useSessionStore.getState().clearSession();
      await Promise.all([
        postWithTimeout(`${basePath}/signout`),
        postWithTimeout(`${apiUrl}/auth/logout`, true),
      ]);
      window.location.assign(redirectTo);
    },
    /** Silent refresh via the rotating refresh cookie; null when the session is gone. */
    refresh,
  };
};

export type AuthClient = ReturnType<typeof createAuthClient>;
