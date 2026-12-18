import path from "node:path";

import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

const nextConfig: NextConfig = {
  // Docker only, and set by the Dockerfile. It is not merely unnecessary
  // elsewhere: `next start` prints "does not work with output: standalone" and
  // is only accidentally fine today because .next still holds the ordinary
  // build beside the traced one. The Playwright boot smoke runs `next build &&
  // next start`, so leaving this on unconditionally would rest CI on the exact
  // combination Next tells you not to use.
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
    "@datarango/forum",
    "@datarango/ui",
    "@datarango/api",
    "@datarango/auth",
    "@datarango/realtime",
    "@datarango/notebook",
  ],

  // Creator pages moved under courses; old links (emails, bookmarks) still land.
  async redirects() {
    return [
      {
        source: "/dashboard/creators/:id",
        destination: "/dashboard/courses/creators/:id",
        permanent: true,
      },
    ];
  },
};

export default withNextIntl(nextConfig);
