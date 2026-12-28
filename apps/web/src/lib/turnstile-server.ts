import type { TurnstileAction } from "./turnstile";

const SITEVERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";

export type TurnstileVerdict = { ok: true } | { ok: false; codes: string[] };

interface SiteverifyResult {
  success: boolean;
  action?: string;
  hostname?: string;
  "error-codes"?: string[];
}

/** The hosts whose pages may issue a token, from TURNSTILE_HOSTNAMES, separated by commas. */
const allowedHostnames = () =>
  (process.env.TURNSTILE_HOSTNAMES ?? "")
    .split(",")
    .map((host) => host.trim().toLowerCase())
    .filter(Boolean);

/**
 * Checks a widget token with Cloudflare. TURNSTILE_SECRET and
 * TURNSTILE_HOSTNAMES are set for production only, which refuses everything
 * without them; previews and local runs have no widget and skip the check.
 */
export const verifyTurnstile = async (
  token: unknown,
  action: TurnstileAction,
  remoteIp: string | null,
): Promise<TurnstileVerdict> => {
  // Trimmed: a pasted secret with a trailing space or newline is refused by Cloudflare.
  const secret = process.env.TURNSTILE_SECRET?.trim();
  if (!secret) {
    return process.env.VERCEL_ENV === "production" ? fail(["missing-input-secret"]) : { ok: true };
  }
  const hostnames = allowedHostnames();
  if (hostnames.length === 0) return fail(["siteverify-no-hostnames"]);
  if (typeof token !== "string" || !token) return { ok: false, codes: ["missing-input-response"] };
  if (token.length > 2048) return { ok: false, codes: ["invalid-input-response"] };

  const body = new URLSearchParams({ secret, response: token });
  if (remoteIp) body.set("remoteip", remoteIp);

  const res = await fetch(SITEVERIFY_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
    cache: "no-store",
    signal: AbortSignal.timeout(10_000),
  }).catch(() => null);
  if (!res) return fail(["siteverify-unreachable"]);

  // Cloudflare answers 400 with its usual body when the secret itself is
  // missing or wrong, so the body is read whatever the status.
  const result = (await res.json().catch(() => null)) as SiteverifyResult | null;
  if (!result) return fail([`siteverify-http-${res.status}`]);
  if (result.success !== true) return fail(result["error-codes"] ?? []);
  if (result.action !== action) return fail(["action-mismatch"]);
  // The token must have been issued on one of our pages.
  if (!hostnames.includes((result.hostname ?? "").toLowerCase())) {
    return fail(["hostname-mismatch"]);
  }
  return { ok: true };
};

/** A refusal that is ours to fix (the secret, the request) is logged; a bad token is not. */
const fail = (codes: string[]): TurnstileVerdict => {
  if (
    codes.some(
      (code) => code.includes("secret") || code.startsWith("siteverify-") || code === "bad-request",
    )
  ) {
    console.error(`Turnstile siteverify refused the request: ${codes.join(", ")}`);
  }
  return { ok: false, codes };
};
