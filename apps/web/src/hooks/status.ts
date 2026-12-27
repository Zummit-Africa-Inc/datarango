"use client";

import { useApi } from "@datarango/api";

export type ServiceStatus = "healthy" | "restarting" | "unhealthy" | "unknown";
export type IncidentCause = "unreachable" | "database" | "messaging" | "degraded";

export interface ApiIncident {
  id: string;
  cause: IncidentCause;
  startedAt: string;
  resolvedAt: string | null;
  /** Null while it is still going on. */
  resolvedInMinutes: number | null;
}

export interface ApiDay {
  /** `yyyy-MM-dd`, UTC. */
  date: string;
  uptimePercent: number;
  downMinutes: number;
}

export interface ApiStatus {
  service: string;
  /** `unknown`: not checked in the last two minutes. */
  status: ServiceStatus;
  lastCheckedAt: string | null;
  responseMs: number | null;
  /** Null until it has been checked once. */
  uptimePercent: number | null;
  /** Only the days it was watched. */
  days: ApiDay[];
  incidents: ApiIncident[];
}

export interface StatusReport {
  generatedAt: string;
  /** The first day covered, `yyyy-MM-dd`. */
  from: string;
  services: ApiStatus[];
}

/** Every service's health and history. The services are checked every 30 seconds. */
export const useApiStatus = ({ months }: { months: number }) =>
  useApi.query<StatusReport>(["service-status", months], "/health/services", {
    params: { months },
    personal: true,
    orgScoped: false,
    refetchInterval: 30_000,
  });
