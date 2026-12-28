import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { verifyTurnstile } from "@/lib/turnstile-server";

import { POST } from "./route";

vi.mock("@/lib/turnstile-server", () => ({ verifyTurnstile: vi.fn() }));

const gateway = vi.fn();

const post = (action = "register") =>
  POST(
    new NextRequest(`https://web.test/api/guarded/${action}`, {
      method: "POST",
      body: JSON.stringify({ email: "a@example.test", turnstileToken: "token" }),
      headers: { "X-Web-Forms-Key": "from-the-browser" },
    }),
    { params: Promise.resolve({ action }) },
  );

const sentKey = () => new Headers(gateway.mock.calls[0]?.[1]?.headers).get("X-Web-Forms-Key");

beforeEach(() => {
  gateway.mockReset().mockResolvedValue(new Response("{}", { status: 202 }));
  vi.stubGlobal("fetch", gateway);
  vi.mocked(verifyTurnstile).mockResolvedValue({ ok: true });
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("the forms behind the bot check", () => {
  it("go to the gateway with the key, trimmed, and without the visitor's token", async () => {
    vi.stubEnv("WEB_FORMS_KEY", " the-key\n");
    expect((await post()).status).toBe(202);
    expect(sentKey()).toBe("the-key");
    expect(JSON.parse(gateway.mock.calls[0]?.[1]?.body)).toEqual({ email: "a@example.test" });
  });

  it("send no key when there is none, whatever the browser sent", async () => {
    vi.stubEnv("WEB_FORMS_KEY", "");
    await post();
    expect(sentKey()).toBeNull();
  });

  it("never reach the gateway when the check fails", async () => {
    vi.stubEnv("WEB_FORMS_KEY", "the-key");
    vi.mocked(verifyTurnstile).mockResolvedValue({ ok: false, codes: ["invalid-input-response"] });
    expect((await post()).status).toBe(403);
    expect(gateway).not.toHaveBeenCalled();
  });
});
