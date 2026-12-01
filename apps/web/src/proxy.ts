import { createAuthProxy } from "@datarango/auth/middleware";

export const proxy = createAuthProxy({ signInUrl: "/signin" });

export const config = {
  // Not /invite: guests see the invitation there and sign in from it.
  matcher: ["/dashboard/:path*"],
};
