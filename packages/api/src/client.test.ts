import { afterEach, describe, expect, it, vi } from "vitest";

import { ApiError, createClient, type ClientConfig } from "./client";

const BASE = "https://gateway.test";

const json = (body: unknown, status = 200, statusText = "") =>
  new Response(JSON.stringify(body), {
    status,
    statusText,
    headers: { "Content-Type": "application/json" },
  });

/** A client over a fake `fetch` that answers with `responses`, in order. */
const setup = (responses: Response[], config: Partial<ClientConfig> = {}) => {
  const fetchMock = vi.fn<typeof fetch>();
  for (const response of responses) fetchMock.mockResolvedValueOnce(response);
  vi.stubGlobal("fetch", fetchMock);
  const api = createClient({ baseUrl: BASE, ...config });
  /** What the client sent on its nth call. */
  const sent = (n = 0) => {
    const [url, init] = fetchMock.mock.calls[n]!;
    return {
      url: String(url),
      init: init!,
      headers: init!.headers as Record<string, string>,
    };
  };
  return { api, fetchMock, sent };
};

const rejection = async (promise: Promise<unknown>): Promise<ApiError> => {
  const error = await promise.then(
    () => null,
    (reason: unknown) => reason,
  );
  expect(error).toBeInstanceOf(ApiError);
  return error as ApiError;
};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("createClient: auth header", () => {
  it("sends the access token as a bearer token", async () => {
    const { api, sent } = setup([json({ id: "c1" })], { getAccessToken: () => "token-1" });

    await expect(api.get("/courses/c1")).resolves.toEqual({ id: "c1" });

    expect(sent().url).toBe(`${BASE}/courses/c1`);
    expect(sent().headers.Authorization).toBe("Bearer token-1");
  });

  it("sends no Authorization header when signed out", async () => {
    const { api, sent } = setup([json({}), json({})], { getAccessToken: () => null });
    await api.get("/catalog");
    expect(sent().headers).not.toHaveProperty("Authorization");

    const bare = setup([json({})]);
    await bare.api.get("/catalog");
    expect(bare.sent().headers).not.toHaveProperty("Authorization");
  });

  it("reads the token on every request, so a refreshed token is used", async () => {
    let token = "old";
    const { api, sent } = setup([json({}), json({})], { getAccessToken: () => token });

    await api.get("/me");
    token = "new";
    await api.get("/me");

    expect(sent(0).headers.Authorization).toBe("Bearer old");
    expect(sent(1).headers.Authorization).toBe("Bearer new");
  });
});

describe("createClient: org scoping", () => {
  it("sends the active organization as X-Org-Id", async () => {
    const { api, sent } = setup([json([])], { getOrgId: () => "org-7" });
    await api.get("/members");
    expect(sent().headers["X-Org-Id"]).toBe("org-7");
  });

  it("sends no X-Org-Id outside an organization", async () => {
    const { api, sent } = setup([json([])], { getOrgId: () => null });
    await api.get("/courses");
    expect(sent().headers).not.toHaveProperty("X-Org-Id");
  });

  it("leaves the organization out of a personal request", async () => {
    const { api, sent } = setup([json({}), json({})], { getOrgId: () => "org-7" });
    await api.get("/economy/billing", { personal: true });
    await api.post("/economy/billing", {}, { personal: true });
    expect(sent(0).headers).not.toHaveProperty("X-Org-Id");
    expect(sent(1).headers).not.toHaveProperty("X-Org-Id");
  });

  it("follows an organization switch between requests", async () => {
    let org: string | null = "org-1";
    const { api, sent } = setup([json([]), json([]), json([])], { getOrgId: () => org });

    await api.get("/members");
    org = "org-2";
    await api.get("/members");
    org = null;
    await api.get("/members");

    expect(sent(0).headers["X-Org-Id"]).toBe("org-1");
    expect(sent(1).headers["X-Org-Id"]).toBe("org-2");
    expect(sent(2).headers).not.toHaveProperty("X-Org-Id");
  });
});

describe("createClient: requests", () => {
  it("adds query params, leaving out empty ones", async () => {
    const { api, sent } = setup([json([]), json([])]);

    await api.get("/courses", {
      params: { page: 2, search: "pandas", status: "", owner: null, tag: undefined },
    });
    await api.get("/courses?sort=new", { params: { page: 1 } });

    expect(sent(0).url).toBe(`${BASE}/courses?page=2&search=pandas`);
    expect(sent(1).url).toBe(`${BASE}/courses?sort=new&page=1`);
  });

  it("sends a JSON body and never answers from the HTTP cache", async () => {
    const { api, sent } = setup([json({ id: "n1" }, 201)]);

    await api.post("/notebooks", { name: "Untitled" });

    expect(sent().init.method).toBe("POST");
    expect(sent().init.body).toBe(JSON.stringify({ name: "Untitled" }));
    expect(sent().init.cache).toBe("no-store");
    expect(sent().headers["Content-Type"]).toBe("application/json");
  });

  it("gives mutations an Idempotency-Key and reads none", async () => {
    const { api, sent } = setup([json({}), json({}), json({})]);

    await api.get("/wallet");
    await api.post("/wallet/purchases", { pack: "small" });
    await api.post("/wallet/purchases", { pack: "small" });

    expect(sent(0).headers).not.toHaveProperty("Idempotency-Key");
    expect(sent(1).headers["Idempotency-Key"]).toMatch(/^[0-9a-f-]{36}$/);
    expect(sent(2).headers["Idempotency-Key"]).not.toBe(sent(1).headers["Idempotency-Key"]);
  });

  it("returns undefined for 204 No Content", async () => {
    const { api } = setup([new Response(null, { status: 204 })]);
    await expect(api.delete("/courses/c1")).resolves.toBeUndefined();
  });
});

describe("createClient: error mapping", () => {
  it("throws ApiError carrying the gateway's problem+json", async () => {
    const problem = {
      type: "https://datarango.com/problems/validation",
      title: "Validation failed",
      status: 422,
      detail: "Give a reason of at least 10 characters.",
      errors: { reason: ["Too short."] },
    };
    const { api } = setup([json(problem, 422)]);

    const error = await rejection(api.post("/billing/overrides", { reason: "no" }));

    expect(error.name).toBe("ApiError");
    expect(error.status).toBe(422);
    expect(error.message).toBe("Give a reason of at least 10 characters.");
    expect(error.fieldErrors).toEqual({ reason: ["Too short."] });
    expect(error.problem).toEqual(problem);
  });

  it("exposes the service's error code, sent as the problem's type", async () => {
    const { api } = setup([
      json(
        {
          type: "billing.payment_unconfirmed",
          title: "A payment for this invoice is still being confirmed. Try again shortly.",
          status: 400,
        },
        400,
      ),
    ]);

    const error = await rejection(api.post("/economy/billing/invoices/1/pay"));

    expect(error.code).toBe("billing.payment_unconfirmed");
  });

  it("uses the problem's title when it has no detail, and no field errors", async () => {
    const { api } = setup([json({ type: "about:blank", title: "Forbidden", status: 403 }, 403)]);

    const error = await rejection(api.get("/admin/staff"));

    expect(error.message).toBe("Forbidden");
    expect(error.fieldErrors).toEqual({});
  });

  it("builds a problem from the status line when the body is not JSON", async () => {
    const { api } = setup([
      new Response("<html>Bad Gateway</html>", { status: 502, statusText: "Bad Gateway" }),
    ]);

    const error = await rejection(api.get("/courses"));

    expect(error.problem).toEqual({ type: "about:blank", title: "Bad Gateway", status: 502 });
    expect(error.message).toBe("Bad Gateway");
  });

  it("lets a network failure through as it is", async () => {
    const { api, fetchMock } = setup([]);
    fetchMock.mockRejectedValueOnce(new TypeError("Failed to fetch"));

    const error = await api.get("/courses").catch((reason: unknown) => reason);

    expect(error).toBeInstanceOf(TypeError);
    expect(error).not.toBeInstanceOf(ApiError);
  });
});

describe("createClient: expired sessions", () => {
  const unauthorized = () => json({ type: "about:blank", title: "Unauthorized", status: 401 }, 401);

  it("refreshes once on a 401 and retries with the new token and the same key", async () => {
    let token = "stale";
    const onUnauthorized = vi.fn(async () => {
      token = "fresh";
      return true;
    });
    const onSessionExpired = vi.fn();
    const { api, fetchMock, sent } = setup([unauthorized(), json({ ok: true })], {
      getAccessToken: () => token,
      onUnauthorized,
      onSessionExpired,
    });

    await expect(api.post("/enrollments", { courseId: "c1" })).resolves.toEqual({ ok: true });

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(onUnauthorized).toHaveBeenCalledTimes(1);
    expect(onSessionExpired).not.toHaveBeenCalled();
    expect(sent(0).headers.Authorization).toBe("Bearer stale");
    expect(sent(1).headers.Authorization).toBe("Bearer fresh");
    expect(sent(1).headers["Idempotency-Key"]).toBe(sent(0).headers["Idempotency-Key"]);
  });

  it("ends the session when the refresh fails, without retrying", async () => {
    const onSessionExpired = vi.fn();
    const { api, fetchMock } = setup([unauthorized()], {
      onUnauthorized: async () => false,
      onSessionExpired,
    });

    const error = await rejection(api.get("/me"));

    expect(error.status).toBe(401);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(onSessionExpired).toHaveBeenCalledTimes(1);
  });

  it("treats a refresh that throws as a failed refresh", async () => {
    const onSessionExpired = vi.fn();
    const { api, fetchMock } = setup([unauthorized()], {
      onUnauthorized: () => Promise.reject(new Error("offline")),
      onSessionExpired,
    });

    const error = await rejection(api.get("/me"));

    expect(error.status).toBe(401);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(onSessionExpired).toHaveBeenCalledTimes(1);
  });

  it("retries only once: a second 401 ends the session", async () => {
    const onUnauthorized = vi.fn(async () => true);
    const onSessionExpired = vi.fn();
    const { api, fetchMock } = setup([unauthorized(), unauthorized()], {
      onUnauthorized,
      onSessionExpired,
    });

    const error = await rejection(api.get("/me"));

    expect(error.status).toBe(401);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(onUnauthorized).toHaveBeenCalledTimes(1);
    expect(onSessionExpired).toHaveBeenCalledTimes(1);
  });
});
