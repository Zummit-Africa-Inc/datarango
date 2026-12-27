export const TURNSTILE_SITE_KEY =
  process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? "0x4AAAAAAG9CP5_FC0CXlodW";

/** Hosts the Cloudflare widget is registered for; anywhere else it cannot load. */
export const TURNSTILE_HOSTS = ["datarango.zummitafrica.com"];

/**
 * Off for now: the sign-up and forgot-password forms show no widget and the
 * server asks Cloudflare nothing. Set to `true` to bring both back.
 */
export const TURNSTILE_ENABLED: boolean = false;

export const turnstileEnabledFor = (hostname: string) =>
  TURNSTILE_ENABLED &&
  (Boolean(process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY) || TURNSTILE_HOSTS.includes(hostname));

export type TurnstileAction = "signup" | "forgot-password" | "creator-application";

export const TURNSTILE_FAILED = "turnstile.failed";
