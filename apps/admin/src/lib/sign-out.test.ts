import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { signOut } from "./sign-out";

const fetchMock = vi.fn();
const assign = vi.fn();

beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock);
  vi.stubGlobal("window", { location: { assign } });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetAllMocks();
});

const paths = () =>
  fetchMock.mock.calls.map(([url]) => String(url).replace(/^https?:\/\/[^/]+/, ""));

describe("signOut", () => {
  it("ends the staff session and this app's, then shows this app's sign-in", async () => {
    // An older accounts still answers with Trustaige's logout, which strands people there.
    fetchMock.mockResolvedValue(Response.json({ endSessionUrl: "https://id.test/end" }));
    await signOut();
    expect(paths()).toEqual(["/auth/staff/logout", "/api/auth/signout"]);
    expect(assign).toHaveBeenCalledWith("/signin");
  });

  it("still signs out here when accounts can't be reached", async () => {
    fetchMock.mockRejectedValue(new Error("offline"));
    await signOut();
    expect(paths()).toContain("/api/auth/signout");
    expect(assign).toHaveBeenCalledWith("/signin");
  });
});
