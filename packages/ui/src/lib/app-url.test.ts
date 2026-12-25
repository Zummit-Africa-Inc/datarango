import { describe, expect, it } from "vitest";

import { resolveAppOrigin, siblingOrigin } from "./app-url";

describe("siblingOrigin", () => {
  it.each([
    ["web", "http://localhost:4001/signin", "http://localhost:4000"],
    ["studio", "http://localhost:4000/dashboard", "http://localhost:4002"],
    ["admin", "http://127.0.0.1:4002", "http://127.0.0.1:4003"],
    ["console", "http://localhost:4001", "http://localhost:4001"],
  ] as const)("keeps local apps on local ports: %s from %s", (app, here, expected) => {
    expect(siblingOrigin(app, here)).toBe(expected);
  });

  it.each([
    ["web", "https://datarango-console.vercel.app/signin", "https://datarango-web.vercel.app"],
    ["web", "https://datarango-studio.vercel.app", "https://datarango-web.vercel.app"],
    ["studio", "https://datarango-admin.vercel.app/users", "https://datarango-studio.vercel.app"],
    ["console", "https://datarango-web.vercel.app", "https://datarango-console.vercel.app"],
    ["console", "https://datarango.vercel.app", "https://datarango-console.vercel.app"],
    ["web", "https://datarango.vercel.app/pricing", "https://datarango.vercel.app"],
  ] as const)("follows one-host-per-app naming: %s from %s", (app, here, expected) => {
    expect(siblingOrigin(app, here)).toBe(expected);
  });

  it.each([
    ["studio", "https://console.datarango.com/members", "https://studio.datarango.com"],
    ["web", "https://console.datarango.com", "https://datarango.com"],
    ["web", "https://admin.datarango.com", "https://datarango.com"],
    ["console", "https://datarango.com/for-teams", "https://console.datarango.com"],
    ["console", "https://www.datarango.com", "https://console.datarango.com"],
  ] as const)("follows a subdomain per app: %s from %s", (app, here, expected) => {
    expect(siblingOrigin(app, here)).toBe(expected);
  });

  it.each([
    [
      "console",
      "https://datarango.zummitafrica.com/signup",
      "https://datarango-console.vercel.app",
    ],
    ["studio", "https://datarango.zummitafrica.com", "https://datarango-studio.vercel.app"],
    ["admin", "https://datarango.zummitafrica.com", "https://datarango-admin.vercel.app"],
    ["web", "https://datarango.zummitafrica.com/pricing", "https://datarango.zummitafrica.com"],
  ] as const)("leaves a web-only domain for the hosted apps: %s from %s", (app, here, expected) => {
    expect(siblingOrigin(app, here)).toBe(expected);
  });

  it("gives up where the address says nothing", () => {
    expect(siblingOrigin("web", "http://192.168.1.20:3000")).toBeNull();
    expect(siblingOrigin("web", "http://localhost:3000")).toBeNull();
    expect(siblingOrigin("web", "not a url")).toBeNull();
  });
});

describe("resolveAppOrigin", () => {
  it("uses the configured origin", () => {
    expect(resolveAppOrigin("web", "https://console.datarango.com", "https://datarango.com/")).toBe(
      "https://datarango.com",
    );
    expect(resolveAppOrigin("web", "http://localhost:4001", "http://localhost:4000")).toBe(
      "http://localhost:4000",
    );
  });

  it("ignores a localhost default on a hosted page", () => {
    expect(
      resolveAppOrigin(
        "web",
        "https://datarango-studio.vercel.app/signin",
        "http://localhost:4000",
      ),
    ).toBe("https://datarango-web.vercel.app");
  });

  it("works the origin out when nothing is configured", () => {
    expect(resolveAppOrigin("console", "https://datarango-web.vercel.app")).toBe(
      "https://datarango-console.vercel.app",
    );
  });

  it("has only the configured value on the server", () => {
    expect(resolveAppOrigin("web", undefined, "https://datarango.com")).toBe(
      "https://datarango.com",
    );
    expect(resolveAppOrigin("web", undefined)).toBe("");
  });
});
