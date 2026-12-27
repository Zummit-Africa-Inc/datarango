import path from "node:path";

import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

/**
 * Passkey prompts from the Trustaige frame (TRUSTAIGE.md §13.1): a
 * cross-origin frame may only ask for a passkey if this page allows its
 * origin. Nothing else is restricted here.
 */
const PERMISSIONS_POLICY = 'publickey-credentials-get=(self "https://id.trustaige.com")';

const nextConfig: NextConfig = {
  // The learner list used to be /users; /users/{id} still finds the person.
  async redirects() {
    return [{ source: "/users", destination: "/learners", permanent: false }];
  },

  async headers() {
    return [
      {
        source: "/:path*",
        headers: [{ key: "Permissions-Policy", value: PERMISSIONS_POLICY }],
      },
    ];
  },

  // Docker only, and set by the Dockerfile. It is not merely unnecessary
  // elsewhere: `next start` prints "does not work with output: standalone" and
  // is only accidentally fine today because .next still holds the ordinary
  // build beside the traced one.
  ...(process.env.BUILD_STANDALONE ? { output: "standalone" as const } : {}),

  // Tracing walks up to find the workspace root, and left to itself it picks
  // whichever lockfile it meets first — on this machine a stray
  // C:\Users\xplic\pnpm-lock.yaml, four levels above the repo. Naming the root
  // keeps the traced file set correct wherever the build runs.
  outputFileTracingRoot: path.join(__dirname, "../.."),

  // Inotify events do not cross the Windows→Linux bind mount that
  // docker-compose.dev.yml uses, so HMR there has to poll for changes instead.
  // Left unset on the host, where native watching works and polling would only
  // burn CPU. It is webpack that acts on it — which is why the dev image runs
  // `next dev --webpack`; Turbopack takes the same value and, on 16.2.10, still
  // never fires.
  ...(process.env.NEXT_WATCH_POLL_MS
    ? { watchOptions: { pollIntervalMs: Number(process.env.NEXT_WATCH_POLL_MS) } }
    : {}),

  transpilePackages: [
    "@datarango/assistant",
    "@datarango/forum",
    "@datarango/ui",
    "@datarango/media",
    "@datarango/course-builder",
    "@datarango/notebook",
    "@datarango/api",
    "@datarango/auth",
  ],
};

export default withNextIntl(nextConfig);
