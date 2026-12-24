import { appUrl } from "@datarango/ui";

/**
 * A link into Studio, where courses are written, on the deployment the
 * console is served from: port 4001 → 4002 locally, `datarango-console.` →
 * `datarango-studio.` on the hosted apps, `console.` → `studio.` on a domain
 * of our own. NEXT_PUBLIC_STUDIO_URL wins when set (see `resolveAppOrigin`).
 */
export const studioUrl = (path: string) => appUrl("studio", path);
