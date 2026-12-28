import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { verifyTurnstile } from "./turnstile-server";

const HOST = "datarango.zummitafrica.com";
const good = { success: true, action: "signup", hostname: HOST };
const siteverify = vi.fn();
const answer = (body: unknown, status = 200) =>
  siteverify.mockResolvedValue(new Response(JSON.stringify(body), { status }));
const verify = (token: unknown = "token") => verifyTurnstile(token, "signup", "203.0.113.7");

beforeEach(() => {
  vi.stubGlobal("fetch", siteverify);
  vi.stubEnv("VERCEL_ENV", "production");
  vi.stubEnv("TURNSTILE_SECRET", " test-secret\n");
  vi.stubEnv("TURNSTILE_HOSTNAMES", `other.example, ${HOST}`);
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});

afterEach(() => {
  siteverify.mockReset();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("verifyTurnstile", () => {
  it("accepts a token issued for this form on one of our hosts", async () => {
    answer(good);
    expect(await verify()).toEqual({ ok: true });
    const sent = siteverify.mock.calls[0]?.[1].body as URLSearchParams;
    expect(Object.fromEntries(sent)).toEqual({
      secret: "test-secret",
      response: "token",
      remoteip: "203.0.113.7",
    });
  });

  it.each([
    ["a used or invented token", { success: false, "error-codes": ["timeout-or-duplicate"] }],
    ["another form's token", { ...good, action: "forgot-password" }],
    ["another site's token", { ...good, hostname: "evil.example" }],
    ["a token with no host", { success: true, action: "signup" }],
    ["a truthy answer that isn't true", { ...good, success: "true" }],
  ])("refuses %s", async (_, body) => {
    answer(body);
    expect((await verify()).ok).toBe(false);
  });

  it.each([[undefined], [""], [42], ["x".repeat(2049)]])(
    "refuses a malformed token without asking Cloudflare",
    async (token) => {
      expect((await verifyTurnstile(token, "signup", null)).ok).toBe(false);
      expect(siteverify).not.toHaveBeenCalled();
    },
  );

  it("refuses when Cloudflare can't be reached", async () => {
    siteverify.mockRejectedValue(new Error("timeout"));
    expect((await verify()).ok).toBe(false);
  });

  it.each(["TURNSTILE_SECRET", "TURNSTILE_HOSTNAMES"])(
    "refuses everything in production without %s",
    async (name) => {
      vi.stubEnv(name, "");
      expect((await verify()).ok).toBe(false);
      expect(siteverify).not.toHaveBeenCalled();
    },
  );

  it("skips the check on previews and locally, which have no secret", async () => {
    vi.stubEnv("VERCEL_ENV", "preview");
    vi.stubEnv("TURNSTILE_SECRET", "");
    expect(await verify()).toEqual({ ok: true });
  });
});
