import { appUrl } from "@datarango/ui";

/**
 * A link into the console, where organizations are run, on the deployment
 * the web app is served from: port 4000 → 4001 locally, `datarango-web.` →
 * `datarango-console.` on the hosted apps, `console.` in front of a domain of
 * our own. NEXT_PUBLIC_CONSOLE_URL wins when set (see `resolveAppOrigin`).
 */
export const consoleUrl = (path: string) => appUrl("console", path);
