import { createAuthProxy } from "@datarango/auth/middleware";

export const proxy = createAuthProxy({
  signInUrl: "/signin",
  // Must match the BFF's client id: the session marker cookie is named after it.
  clientId: process.env.AUTH_CLIENT_ID ?? "datarango-web",
});

export const config = {
  // Not /invite: guests see the invitation there and sign in from it.
  // /checkout is where a learner lands after paying; confirming needs their session.
  matcher: ["/dashboard/:path*", "/checkout/:path*"],
};
