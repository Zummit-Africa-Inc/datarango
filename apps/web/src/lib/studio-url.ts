/**
 * A link into Studio, where creators work.
 *
 * NEXT_PUBLIC_STUDIO_URL wins when set. Otherwise it's worked out from where
 * the web app is served: port 4000 → 4002 locally, `studio.` in front of the
 * host (minus any `www.`) in a deployment.
 */
export const studioUrl = (path: string) => {
  const configured = process.env.NEXT_PUBLIC_STUDIO_URL;
  if (configured) return `${configured.replace(/\/$/, "")}${path}`;
  if (typeof window === "undefined") return path;

  const here = new URL(window.location.href);
  const target = new URL(here.origin);
  if (here.port === "4000") target.port = "4002";
  else target.hostname = `studio.${here.hostname.replace(/^www\./, "")}`;
  return `${target.origin}${path}`;
};
