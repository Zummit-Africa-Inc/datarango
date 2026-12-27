import type { MetadataRoute } from "next";

import { ACCESSIBILITY_STATEMENT } from "@/content/legal/accessibility";
import { COOKIE_POLICY } from "@/content/legal/cookies";
import { PRIVACY_POLICY } from "@/content/legal/privacy";
import { REFUND_POLICY } from "@/content/legal/refunds";
import { TERMS_OF_USE } from "@/content/legal/terms";
import { SITE_URL } from "@/lib/site-url";

/**
 * The public pages worth indexing. Catalog items have no public page of their
 * own (they open in the dashboard), so the catalog index pages stand for them.
 * Add a route here when a new public marketing page ships.
 */
const PAGES: { path: string; priority: number; changeFrequency: "daily" | "weekly" | "monthly" }[] =
  [
    { path: "/", priority: 1, changeFrequency: "weekly" },
    { path: "/courses", priority: 0.9, changeFrequency: "daily" },
    { path: "/competitions", priority: 0.8, changeFrequency: "daily" },
    { path: "/datasets", priority: 0.7, changeFrequency: "weekly" },
    { path: "/quizzes", priority: 0.7, changeFrequency: "weekly" },
    { path: "/pricing", priority: 0.8, changeFrequency: "monthly" },
    { path: "/for-teams", priority: 0.8, changeFrequency: "monthly" },
    { path: "/for-creators", priority: 0.7, changeFrequency: "monthly" },
    { path: "/for-creators/apply", priority: 0.6, changeFrequency: "monthly" },
    { path: "/about", priority: 0.5, changeFrequency: "monthly" },
    { path: "/blog", priority: 0.5, changeFrequency: "weekly" },
    { path: "/careers", priority: 0.4, changeFrequency: "monthly" },
    { path: "/contact", priority: 0.5, changeFrequency: "monthly" },
    { path: "/status", priority: 0.3, changeFrequency: "daily" },
    { path: "/signup", priority: 0.6, changeFrequency: "monthly" },
  ];

const LEGAL = [
  { path: "/privacy-policy", updated: PRIVACY_POLICY.updated },
  { path: "/terms-of-use", updated: TERMS_OF_USE.updated },
  { path: "/cookie-policy", updated: COOKIE_POLICY.updated },
  { path: "/refund-policy", updated: REFUND_POLICY.updated },
  { path: "/accessibility", updated: ACCESSIBILITY_STATEMENT.updated },
];

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    ...PAGES.map(({ path, priority, changeFrequency }) => ({
      url: `${SITE_URL}${path}`,
      changeFrequency,
      priority,
    })),
    ...LEGAL.map(({ path, updated }) => ({
      url: `${SITE_URL}${path}`,
      lastModified: new Date(updated),
      changeFrequency: "yearly" as const,
      priority: 0.3,
    })),
  ];
}
