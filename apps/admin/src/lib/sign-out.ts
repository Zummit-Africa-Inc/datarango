import { createAuthClient } from "@datarango/auth";

const auth = createAuthClient({ logoutPath: "/auth/staff/logout" });

/**
 * Ends the staff session on accounts and this app's tokens, then goes to this
 * app's sign-in page. Trustaige's own session can outlive it, so accounts makes
 * Trustaige ask for the passkey at every staff sign-in.
 */
export const signOut = () => auth.signOut("/signin");
