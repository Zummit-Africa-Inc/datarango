import { tokenStore } from "./token";
import { useSessionStore } from "./store";

interface AuthClientConfig {
  /** BFF mount point in the host app (default "/api/auth"). */
  basePath?: string;
  /** The gateway, which holds the accounts sign-in cookie (default NEXT_PUBLIC_API_URL). */
  apiUrl?: string;
  /** Where the gateway ends the sign-in: staff have their own (default "/auth/logout"). */
  logoutPath?: string;
}

/** Shared by every client on the page: the layout and the api layer each make one. */
let refreshing: Promise<string | null> | null = null;
let signingOut = false;

/** Heard by the app's other tabs, so they stop showing the person who left. */
export const SIGNED_OUT_CHANNEL = "dr.auth.signed-out";

/** True from the click until the page is gone. */
export const isSigningOut = () => signingOut;

const TIMEOUT_MS = 5_000;
const never = () => new Promise<never>(() => undefined);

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
  logoutPath = "/auth/logout",
}: AuthClientConfig = {}) => {
  const refresh = (): Promise<string | null> => {
    // Once signing out, no answer at all: "no session" would make the page's
    // guard navigate away and cancel the requests that end the session.
    if (signingOut) return never();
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
    return refreshing.then((token) => (signingOut ? never() : token));
  };

  const postWithTimeout = async (
    url: string,
    { credentials = false, token = null }: { credentials?: boolean; token?: string | null } = {},
  ): Promise<void> => {
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), TIMEOUT_MS);
    try {
      await fetch(url, {
        method: "POST",
        ...(credentials ? { credentials: "include" as const } : {}),
        // Skips ngrok's free-plan browser warning when the API is tunnelled.
        headers: {
          "ngrok-skip-browser-warning": "1",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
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
    /**
     * Ends the app's session and the accounts sign-in behind it. Without the
     * second, the next page that needs a session signs the person straight
     * back in, so "sign out" and "switch account" would do nothing.
     *
     * The session store is left alone until the page goes: marking the person
     * a guest makes the route guards navigate, which cancels these requests.
     */
    signOut: async (redirectTo = "/"): Promise<void> => {
      if (signingOut) return;
      // A refresh that lands after the sign-out would put the cookies back.
      const pending = refreshing;
      signingOut = true;
      if (pending) {
        await Promise.race([pending, new Promise((done) => window.setTimeout(done, TIMEOUT_MS))]);
      }

      await Promise.all([
        postWithTimeout(`${basePath}/signout`),
        postWithTimeout(`${apiUrl}${logoutPath}`, {
          credentials: true,
          // Ends this app's session even where the browser withholds the
          // sign-in cookie from another site. Staff sign-out goes by cookie.
          token: logoutPath === "/auth/logout" ? tokenStore.get() : null,
        }),
      ]);

      tokenStore.clear();
      try {
        useSessionStore.setState({ activeOrgId: null });
      } catch {
        // Storage can be blocked; that is no reason to stay on the page.
      }
      if (typeof BroadcastChannel !== "undefined") {
        const channel = new BroadcastChannel(SIGNED_OUT_CHANNEL);
        channel.postMessage(null);
        channel.close();
      }
      // The Back button can bring this page back as it was, person and all.
      window.addEventListener("pageshow", (event) => {
        if (event.persisted) window.location.reload();
      });
      window.location.assign(redirectTo);
    },
    /** Silent refresh via the rotating refresh cookie; null when the session is gone. */
    refresh,
  };
};

export type AuthClient = ReturnType<typeof createAuthClient>;
