import type { MetadataRoute } from "next";

/** A signed-in workspace: keep every crawler out. The public site is the web app. */
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", disallow: "/" } };
}
