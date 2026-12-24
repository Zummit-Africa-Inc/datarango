import { appUrl } from "@datarango/ui";

/**
 * A link into Studio, where creators work, on the deployment the web app is
 * served from: port 4000 → 4002 locally, `datarango-web.` → `datarango-studio.`
 * on the hosted apps, `studio.` in front of a domain of our own.
 * NEXT_PUBLIC_STUDIO_URL wins when set (see `resolveAppOrigin`).
 */
export const studioUrl = (path: string) => appUrl("studio", path);
