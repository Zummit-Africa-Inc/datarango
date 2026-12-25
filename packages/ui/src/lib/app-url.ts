/**
 * Links from one Datarango app to another (web, console, studio, admin).
 *
 * The apps are served from more than one place at once: `localhost` ports for
 * the person running the stack, `datarango-<app>.vercel.app` for the hosted
 * staging apps, `<app>.datarango.com` in production. A link to another app has
 * to stay on the deployment the person is on, so it is worked out from the
 * page's own address rather than read from a build-time variable alone: a
 * variable left at its `localhost` default sent people on a hosted app to
 * `http://localhost:4000`.
 */
export type DatarangoApp = "web" | "console" | "studio" | "admin";

const PORTS: Record<DatarangoApp, string> = {
  web: "4000",
  console: "4001",
  studio: "4002",
  admin: "4003",
};

const APPS = Object.keys(PORTS) as DatarangoApp[];
const SUFFIX = new RegExp(`-(${APPS.join("|")})$`);

/**
 * Domains that serve the web app only. The other apps have no host under
 * them, so their links go to the hosted apps named here instead of to a
 * made-up `datarango-console.zummitafrica.com`.
 */
const WEB_ONLY_HOSTS: Record<string, (app: DatarangoApp) => string> = {
  "datarango.zummitafrica.com": (app) => `datarango-${app}.vercel.app`,
};

const isLocal = (hostname: string) =>
  hostname === "localhost" || hostname === "127.0.0.1" || hostname === "[::1]";

const isAddress = (hostname: string) => /^[\d.]+$/.test(hostname) || hostname.startsWith("[");

/**
 * The origin of `app` on the deployment that serves `here` (a page address).
 *
 * - Local ports: `localhost:4001` → `localhost:4000`.
 * - One host per app with the app in the first label, the way Vercel names
 *   projects: `datarango-console.vercel.app` → `datarango-web.vercel.app`.
 *   From an unsuffixed web host, `datarango.vercel.app` → `datarango-console.vercel.app`.
 * - A subdomain per app: `console.datarango.com` → `studio.datarango.com`, and
 *   web on the bare domain: `console.datarango.com` → `datarango.com`,
 *   `www.datarango.com` → `console.datarango.com`.
 * - A domain that serves web only (`WEB_ONLY_HOSTS`):
 *   `datarango.zummitafrica.com` → `datarango-console.vercel.app`.
 *
 * Null when the address gives nothing to go on (a bare IP on an unknown port).
 */
export const siblingOrigin = (app: DatarangoApp, here: string | URL): string | null => {
  let url: URL;
  try {
    url = new URL(here);
  } catch {
    return null;
  }

  const target = new URL(url.origin);
  if (Object.values(PORTS).includes(url.port)) {
    target.port = PORTS[app];
    return target.origin;
  }
  if (isLocal(url.hostname) || isAddress(url.hostname)) return null;

  const elsewhere = WEB_ONLY_HOSTS[url.hostname];
  if (elsewhere) {
    if (app === "web") return url.origin;
    target.hostname = elsewhere(app);
    return target.origin;
  }

  const [first = "", ...rest] = url.hostname.split(".");
  const parent = rest.join(".");
  if (!parent) return null;

  // datarango-console.vercel.app
  if (SUFFIX.test(first)) {
    target.hostname = `${first.replace(SUFFIX, "")}-${app}.${parent}`;
    return target.origin;
  }

  // console.datarango.com
  if ((APPS as string[]).includes(first) && first !== "web") {
    target.hostname = app === "web" ? parent : `${app}.${parent}`;
    return target.origin;
  }

  // This is the web app: on a shared hosting domain, or on its own domain.
  if (app === "web") return url.origin;
  if (rest.length >= 2 && !first.startsWith("www")) {
    // datarango.vercel.app → datarango-console.vercel.app
    target.hostname = `${first}-${app}.${parent}`;
    return target.origin;
  }
  target.hostname = `${app}.${url.hostname.replace(/^www\./, "")}`;
  return target.origin;
};

/**
 * The origin to use for `app`: `configured` (its `NEXT_PUBLIC_*_URL`) when
 * set, unless it points at this machine while the page is served from
 * somewhere else, which is a build that kept the local default. Then, and
 * when nothing is configured, the origin is worked out from the page.
 */
export const resolveAppOrigin = (
  app: DatarangoApp,
  here: string | URL | undefined,
  configured?: string,
): string => {
  const fixed = configured?.replace(/\/+$/, "") || "";
  if (!here) return fixed;

  let page: URL;
  try {
    page = new URL(here);
  } catch {
    return fixed;
  }

  let stale = false;
  if (fixed) {
    try {
      stale = isLocal(new URL(fixed).hostname) && !isLocal(page.hostname);
    } catch {
      stale = true;
    }
  }
  if (fixed && !stale) return fixed;
  return siblingOrigin(app, page) ?? fixed;
};

// Packages that compile this file don't all load Node's types; the bundler
// replaces these reads with literals, so only the shape matters here.
declare const process: { env: Record<string, string | undefined> };

// Spelled out one by one: the bundler only inlines literal property reads.
const configuredOrigin = (app: DatarangoApp): string | undefined =>
  ({
    web: process.env.NEXT_PUBLIC_WEB_URL,
    console: process.env.NEXT_PUBLIC_CONSOLE_URL,
    studio: process.env.NEXT_PUBLIC_STUDIO_URL,
    admin: process.env.NEXT_PUBLIC_ADMIN_URL,
  })[app];

/**
 * The origin of another Datarango app, for the page being viewed. In the
 * browser only: on the server there is no page address, so it is the
 * configured value or an empty string (see `useAppOrigin` for markup).
 */
export const appOrigin = (app: DatarangoApp): string =>
  resolveAppOrigin(
    app,
    typeof window === "undefined" ? undefined : window.location.href,
    configuredOrigin(app),
  );

/** `path` on another Datarango app, for the page being viewed. */
export const appUrl = (app: DatarangoApp, path = ""): string => `${appOrigin(app)}${path}`;
