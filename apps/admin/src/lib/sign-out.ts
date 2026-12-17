import { TUNNEL_HEADERS } from "@datarango/ui";
const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080";

/**
 * Ends the staff session on accounts and this app's tokens, then Trustaige's
 * session too (TRUSTAIGE.md §6.3), so the next person at this browser has to
 * sign in rather than finishing silently on someone else's session.
 */
export const signOut = async () => {
  const res = await fetch(`${API_URL}/auth/staff/logout`, {
    method: "POST",
    credentials: "include",
    headers: TUNNEL_HEADERS,
  }).catch(() => null);
  const body = res?.ok
    ? ((await res.json().catch(() => null)) as { endSessionUrl?: string | null } | null)
    : null;
  // Not auth.signOut(): it navigates to "/" itself, racing the redirect below.
  await fetch("/api/auth/signout", { method: "POST" }).catch(() => undefined);
  window.location.assign(body?.endSessionUrl || "/signin");
};
