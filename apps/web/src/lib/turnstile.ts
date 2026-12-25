export const TURNSTILE_SITE_KEY =
  process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? "0x4AAAAAAG9CP5_FC0CXlodW";

/** Hosts the Cloudflare widget is registered for; anywhere else it cannot load. */
export const TURNSTILE_HOSTS = ["datarango.zummitafrica.com"];

export const turnstileEnabledFor = (hostname: string) =>
  Boolean(process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY) || TURNSTILE_HOSTS.includes(hostname);

export type TurnstileAction = "signup" | "forgot-password";

export const TURNSTILE_FAILED = "turnstile.failed";
