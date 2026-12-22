import type { TurnstileAction } from "./turnstile";

const SITEVERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";

export type TurnstileVerdict = { ok: true } | { ok: false; codes: string[] };

interface SiteverifyResult {
  success: boolean;
  action?: string;
  "error-codes"?: string[];
}

/**
 * Checks a widget token with Cloudflare. The secret is set for production only,
 * so previews and local runs, which have no widget either, skip the check.
 */
export const verifyTurnstile = async (
  token: unknown,
  action: TurnstileAction,
  remoteIp: string | null,
): Promise<TurnstileVerdict> => {
  const secret = process.env.TURNSTILE_KEY;
  if (!secret) {
    return process.env.VERCEL_ENV === "production"
      ? { ok: false, codes: ["missing-input-secret"] }
      : { ok: true };
  }
  if (typeof token !== "string" || !token) return { ok: false, codes: ["missing-input-response"] };

  const body = new URLSearchParams({ secret, response: token });
  if (remoteIp) body.set("remoteip", remoteIp);

  const init = { method: "POST", body, cache: "no-store" } as const;
  const res = await fetch(SITEVERIFY_URL, init).catch(() => null);
  if (!res?.ok) return { ok: false, codes: ["siteverify-unreachable"] };

  const result = (await res.json().catch(() => null)) as SiteverifyResult | null;
  if (!result?.success) return { ok: false, codes: result?.["error-codes"] ?? [] };
  if (result.action !== action) return { ok: false, codes: ["action-mismatch"] };
  return { ok: true };
};
