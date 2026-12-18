/**
 * A link into the console, where organizations are run.
 *
 * NEXT_PUBLIC_CONSOLE_URL wins when set. Otherwise it's worked out from where
 * the web app is served: port 4000 → 4001 locally, `console.` in front of the
 * host (minus any `www.`) in a deployment.
 */
export const consoleUrl = (path: string) => {
  const configured = process.env.NEXT_PUBLIC_CONSOLE_URL;
  if (configured) return `${configured.replace(/\/$/, "")}${path}`;
  if (typeof window === "undefined") return path;

  const here = new URL(window.location.href);
  const target = new URL(here.origin);
  if (here.port === "4000") target.port = "4001";
  else target.hostname = `console.${here.hostname.replace(/^www\./, "")}`;
  return `${target.origin}${path}`;
};
