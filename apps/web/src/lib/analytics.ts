/**
 * Google Analytics, loaded only after the visitor allows analytics cookies.
 * Everything that decides what Google gets to see is in this file.
 */

/** The GA4 measurement ID ("G-…"). Unset = no analytics, and nothing to consent to. */
export const GA_ID = process.env.NEXT_PUBLIC_GA_ID?.trim() ?? "";

/** Addresses whose last part is a secret or names a person. */
const PRIVATE_PATHS = ["/invite", "/creator-invite", "/verify"];

/** The path as reported: "/invite/abc" becomes "/invite/[private]". */
export const reportedPath = (pathname: string): string => {
  const base = PRIVATE_PATHS.find((path) => pathname.startsWith(`${path}/`));
  return base ? `${base}/[private]` : pathname;
};

/**
 * An address as reported. Of the query only campaign tags are kept: the rest
 * holds reset tokens, sign-in challenges, invited emails and search words.
 */
export const reportedUrl = (href: string): string => {
  const url = new URL(href);
  const campaign = [...url.searchParams].filter(([name]) => name.startsWith("utm_"));
  const query = new URLSearchParams(campaign).toString();
  return `${url.origin}${reportedPath(url.pathname)}${query ? `?${query}` : ""}`;
};

/** Where the visitor came from: our own addresses are cleaned like any other. */
export const reportedReferrer = (referrer: string, origin: string): string => {
  try {
    return new URL(referrer).origin === origin ? reportedUrl(referrer) : referrer;
  } catch {
    return "";
  }
};

/** A private page's title can name the person too, so its path stands in. */
export const reportedTitle = (pathname: string, title: string): string => {
  const path = reportedPath(pathname);
  return path === pathname ? title : path;
};

type GtagWindow = Window & { dataLayer?: unknown[] } & Record<`ga-disable-${string}`, boolean>;
const page = () => window as unknown as GtagWindow;

/** gtag.js only reads real `arguments` objects from the queue, not arrays. */
function gtag(..._args: unknown[]) {
  // eslint-disable-next-line prefer-rest-params
  (page().dataLayer ??= []).push(arguments);
}

let loaded = false;
let previous = "";

/** Starts, or resumes, measuring. Call only with the visitor's consent. */
export const startAnalytics = (id: string) => {
  page()[`ga-disable-${id}`] = false;
  if (loaded) return;
  loaded = true;
  previous = reportedReferrer(document.referrer, window.location.origin);
  gtag("consent", "default", {
    analytics_storage: "granted",
    ad_storage: "denied",
    ad_user_data: "denied",
    ad_personalization: "denied",
  });
  gtag("js", new Date());
  gtag("config", id, {
    // Sent by `trackPage`, with the address cleaned first.
    send_page_view: false,
    page_location: reportedUrl(window.location.href),
    page_referrer: previous,
    page_title: reportedTitle(window.location.pathname, document.title),
    allow_google_signals: false,
    allow_ad_personalization_signals: false,
    // This host only, not every zummitafrica.com site.
    cookie_domain: "none",
  });
  const script = document.createElement("script");
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(id)}`;
  document.head.appendChild(script);
};

/** Reports the page on screen. Later events on it carry the same cleaned address. */
export const trackPage = () => {
  const location = reportedUrl(window.location.href);
  const details = {
    page_location: location,
    page_referrer: previous,
    page_title: reportedTitle(window.location.pathname, document.title),
  };
  gtag("set", details);
  gtag("event", "page_view", details);
  previous = location;
};

/** Stops measuring and removes what Google Analytics stored. */
export const stopAnalytics = (id: string) => {
  page()[`ga-disable-${id}`] = true;
  for (const cookie of document.cookie.split("; ")) {
    const name = cookie.split("=")[0]!;
    if (name === "_ga" || name.startsWith("_ga_")) document.cookie = `${name}=; Max-Age=0; Path=/`;
  }
};
