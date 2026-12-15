/**
 * Cookie names for one app's session.
 *
 * Every app used to share `dr_refresh` / `dr_session`. Browsers don't separate
 * cookies by port, so on localhost (and under a shared cookie domain) signing
 * in to admin handed studio the same refresh cookie, and studio showed that
 * person signed in even when they had no business there. Naming each app's
 * cookies after its OAuth client keeps every app on tokens it was issued.
 *
 * @param clientId - The app's OAuth client id, e.g. "datarango-admin".
 * @returns The app's cookie names, e.g. `dr_admin_refresh`.
 */
export const authCookieNames = (clientId: string) => {
  const app = clientId
    .replace(/^datarango-/, "")
    .replace(/[^a-z0-9]/gi, "_")
    .toLowerCase();
  const prefix = `dr_${app}`;
  return {
    refresh: `${prefix}_refresh`,
    session: `${prefix}_session`,
    pkce: `${prefix}_pkce`,
    state: `${prefix}_state`,
  };
};

/** Names every app used before they were split; cleared on sign-out so nothing stale lingers. */
export const LEGACY_AUTH_COOKIES = ["dr_refresh", "dr_session", "dr_pkce", "dr_state"] as const;
