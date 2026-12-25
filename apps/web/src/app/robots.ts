import type { MetadataRoute } from "next";

import { SITE_URL } from "@/lib/site-url";

/**
 * Public marketing pages are crawlable; signed-in areas, sign-in flows, API
 * routes and pages that name a person (certificate checks) are not. Open
 * Graph images stay allowed so link previews work.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: [
        "/dashboard",
        "/checkout",
        "/api/",
        "/design-system",
        "/verify/",
        "/invite/",
        "/creator-invite/",
        "/mfa",
        "/reset-password",
        "/forgot-password",
        "/verify-email",
        "/unsubscribe",
        "/newsletter/",
      ],
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
