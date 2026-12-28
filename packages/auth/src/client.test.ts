import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const fetchMock = vi.fn();
const assign = vi.fn();

beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock);
  vi.stubGlobal("window", {
    location: { assign },
    localStorage: { getItem: () => null, setItem: () => undefined, removeItem: () => undefined },
    addEventListener: vi.fn(),
    setTimeout,
    clearTimeout,
  });
  vi.resetModules();
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetAllMocks();
});

const load = async () => {
  const { createAuthClient } = await import("./client");
  const { useSessionStore } = await import("./store");
  const { tokenStore } = await import("./token");
  useSessionStore.setState({ status: "authenticated" });
  return { createAuthClient, useSessionStore, tokenStore };
};

const settled = <T>(promise: Promise<T>) =>
  Promise.race([
    promise.then(() => "answered"),
    new Promise<string>((done) => setTimeout(() => done("waiting"), 20)),
  ]);

describe("signOut", () => {
  it("never makes the page a guest, which would cancel the requests, and leaves last", async () => {
    const { createAuthClient, useSessionStore, tokenStore } = await load();
    tokenStore.set("access", 600);
    const seen: string[] = [];
    fetchMock.mockImplementation(async (url: string) => {
      seen.push(`${url} ${useSessionStore.getState().status}`);
      expect(assign).not.toHaveBeenCalled();
      return new Response("{}");
    });

    await createAuthClient({ apiUrl: "https://api.test" }).signOut("/signin");

    expect(seen.sort()).toEqual([
      "/api/auth/signout authenticated",
      "https://api.test/auth/logout authenticated",
    ]);
    const logout = fetchMock.mock.calls.find(([url]) => url.endsWith("/auth/logout"))![1];
    expect(logout.credentials).toBe("include");
    expect(logout.headers.Authorization).toBe("Bearer access");
    expect(tokenStore.get()).toBeNull();
    expect(assign).toHaveBeenCalledExactlyOnceWith("/signin");
  });

  it("waits for a refresh already on its way, so its cookies are the ones cleared", async () => {
    const { createAuthClient } = await load();
    let land: (response: Response) => void = () => undefined;
    fetchMock.mockImplementation((url: string) =>
      url.endsWith("/refresh")
        ? new Promise<Response>((done) => (land = done))
        : Promise.resolve(new Response("{}")),
    );
    // The api layer and the layout each hold a client of their own.
    const refresh = createAuthClient().refresh();
    const out = createAuthClient().signOut();

    await Promise.resolve();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    land(Response.json({ accessToken: "late", expiresIn: 600 }));
    await out;

    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(await settled(refresh)).toBe("waiting");
  });

  it("starts no refresh once it has begun, and ignores a second click", async () => {
    const { createAuthClient } = await load();
    fetchMock.mockResolvedValue(new Response("{}"));
    const auth = createAuthClient();
    await Promise.all([auth.signOut(), auth.signOut()]);

    expect(await settled(auth.refresh())).toBe("waiting");
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(assign).toHaveBeenCalledTimes(1);
  });

  it("still leaves when nothing answers", async () => {
    const { createAuthClient } = await load();
    fetchMock.mockRejectedValue(new Error("offline"));
    await createAuthClient().signOut();
    expect(assign).toHaveBeenCalledWith("/");
  });
});
