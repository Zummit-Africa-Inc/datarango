/**
 * A link into Studio, where courses are written.
 *
 * NEXT_PUBLIC_STUDIO_URL wins when set. Otherwise it's worked out from where
 * the console is served: port 4001 → 4002 locally, `console.` → `studio.` in
 * a deployment.
 */
export const studioUrl = (path: string) => {
  const configured = process.env.NEXT_PUBLIC_STUDIO_URL;
  if (configured) return `${configured.replace(/\/$/, "")}${path}`;
  if (typeof window === "undefined") return path;

  const here = new URL(window.location.href);
  const studio = new URL(here.origin);
  if (here.port === "4001") studio.port = "4002";
  else studio.hostname = here.hostname.replace(/^console\./, "studio.");
  return `${studio.origin}${path}`;
};
