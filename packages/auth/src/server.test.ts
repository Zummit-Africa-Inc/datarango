import { describe, expect, it } from "vitest";

import { requestOrigin } from "./server";

const from = (headers: Record<string, string>) => new Headers(headers);

describe("requestOrigin", () => {
  it("uses appUrl when the request is for that host", () => {
    expect(requestOrigin(from({ host: "localhost:4002" }), "http://localhost:4002")).toBe(
      "http://localhost:4002",
    );
    expect(
      requestOrigin(from({ host: "studio.datarango.com" }), "https://studio.datarango.com/"),
    ).toBe("https://studio.datarango.com");
  });

  it("answers on the hosted app when the build kept the localhost default", () => {
    expect(
      requestOrigin(
        from({ host: "datarango-studio.vercel.app", "x-forwarded-proto": "https" }),
        "http://localhost:4002",
      ),
    ).toBe("https://datarango-studio.vercel.app");
  });

  it("prefers the host a proxy forwarded", () => {
    expect(
      requestOrigin(
        from({
          host: "10.0.0.7:3000",
          "x-forwarded-host": "datarango-console.vercel.app, internal",
          "x-forwarded-proto": "https,http",
        }),
        "http://localhost:4001",
      ),
    ).toBe("https://datarango-console.vercel.app");
  });

  it("keeps a local request on http", () => {
    expect(requestOrigin(from({ host: "localhost:4000" }), "https://datarango.com", "https:")).toBe(
      "http://localhost:4000",
    );
    expect(requestOrigin(from({ host: "127.0.0.1:4001" }), "https://console.datarango.com")).toBe(
      "http://127.0.0.1:4001",
    );
  });

  it("assumes https for a public host when no proxy says", () => {
    expect(
      requestOrigin(from({ host: "datarango.zummitafrica.com" }), "http://localhost:4000"),
    ).toBe("https://datarango.zummitafrica.com");
  });

  it("falls back to appUrl without a usable host", () => {
    expect(requestOrigin(from({}), "http://localhost:4003")).toBe("http://localhost:4003");
    expect(requestOrigin(from({ host: "evil.test/path?x" }), "http://localhost:4003")).toBe(
      "http://localhost:4003",
    );
  });
});
