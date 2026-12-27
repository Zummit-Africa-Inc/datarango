import { describe, expect, it } from "vitest";

import type { ApiStatus, ServiceStatus } from "@/hooks/status";

import { allIncidents, daySlots, overallStatus } from "./status";

const service = (status: ServiceStatus, extra: Partial<ApiStatus> = {}): ApiStatus => ({
  service: "ai",
  status,
  lastCheckedAt: null,
  responseMs: null,
  uptimePercent: null,
  days: [],
  incidents: [],
  ...extra,
});

describe("overallStatus", () => {
  it.each([
    [["healthy", "healthy"], "normal"],
    [["healthy", "restarting"], "restarting"],
    [["restarting", "unhealthy", "unknown"], "down"],
    [["healthy", "unknown"], "partial"],
    [["unknown", "unknown"], "unavailable"],
    [[], "unavailable"],
  ] as [ServiceStatus[], string][])("%j is %s", (statuses, expected) => {
    expect(overallStatus(statuses.map((status) => service(status)))).toBe(expected);
  });
});

describe("daySlots", () => {
  it("has a slot for every day, and leaves unwatched ones empty", () => {
    const day = { date: "2027-01-01", uptimePercent: 99, downMinutes: 4 };
    const slots = daySlots("2026-12-30", "2027-01-02T00:05:00+00:00", [day]);
    expect(slots.map((slot) => slot.date)).toEqual([
      "2026-12-30",
      "2026-12-31",
      "2027-01-01",
      "2027-01-02",
    ]);
    expect(slots.map((slot) => slot.day)).toEqual([null, null, day, null]);
  });
});

describe("allIncidents", () => {
  it("puts every service's incidents in one list, newest first", () => {
    const incident = (id: string, startedAt: string) => ({
      id,
      startedAt,
      cause: "database" as const,
      resolvedAt: null,
      resolvedInMinutes: null,
    });
    const list = allIncidents([
      service("healthy", { incidents: [incident("old", "2026-12-01T10:00:00Z")] }),
      service("healthy", {
        service: "arena",
        incidents: [incident("new", "2026-12-02T10:00:00Z")],
      }),
    ]);
    expect(list.map(({ id, service }) => [id, service])).toEqual([
      ["new", "arena"],
      ["old", "ai"],
    ]);
  });
});
