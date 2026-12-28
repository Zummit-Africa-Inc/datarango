import { TUNNEL_HEADERS } from "@datarango/ui";
const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080";

/**
 * Ends the staff session on accounts and this app's tokens, then goes to this
 * app's sign-in page. Trustaige's own session can outlive it, so accounts makes
 * Trustaige ask for the passkey at every staff sign-in.
 */
export const signOut = async () => {
  await fetch(`${API_URL}/auth/staff/logout`, {
    method: "POST",
    credentials: "include",
    headers: TUNNEL_HEADERS,
  }).catch(() => undefined);
  // Not auth.signOut(): it navigates to "/" itself, racing the redirect below.
  await fetch("/api/auth/signout", { method: "POST" }).catch(() => undefined);
  window.location.assign("/signin");
};
