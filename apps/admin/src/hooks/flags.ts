"use client";

import { useApi } from "@datarango/api";

/**
 * Feature flags. A flag starts off; when enabled it is on for its targeted
 * organizations and for a stable percentage of everyone else, and off for
 * every member of an organization it is switched off for. Every change,
 * deleting included, needs a reason and goes into the flag's history.
 */

export interface FlagOrg {
  id: string;
  name: string | null;
}

export interface FeatureFlag {
  id: string;
  key: string;
  name: string;
  description: string | null;
  enabled: boolean;
  rolloutPercent: number;
  orgs: FlagOrg[];
  /** Organizations whose members never get the flag, whatever else says on. */
  excludedOrgs: FlagOrg[];
  createdAt: string;
  updatedAt: string;
  updatedBy: string | null;
}

export interface FlagChange {
  id: string;
  flagKey: string;
  action: "created" | "updated" | "deleted";
  summary: string;
  reason: string;
  at: string;
  actor: string | null;
}

const FLAGS = ["staff-flags"];

export const useFeatureFlags = (enabled = true) =>
  useApi.query<{ flags: FeatureFlag[]; history: FlagChange[] }>(FLAGS, "/staff/flags", {
    orgScoped: false,
    enabled,
  });

export const useCreateFlag = () =>
  useApi.mutation<
    { key: string; name: string; description: string | null; reason: string },
    { key: string }
  >("/staff/flags", {
    method: "POST",
    invalidates: [FLAGS],
    toast: { success: "Flag created. It starts off." },
  });

export const useUpdateFlag = () =>
  useApi.mutation<
    {
      key: string;
      name: string;
      description: string | null;
      enabled: boolean;
      rolloutPercent: number;
      orgIds: string[];
      excludedOrgIds: string[];
      reason: string;
    },
    { key: string }
  >((v) => `/staff/flags/${v.key}`, {
    method: "PUT",
    invalidates: [FLAGS],
    toast: { success: "Flag updated" },
  });

/** Removes a flag. Apps read it as off from then on; its changes stay in the history. */
export const useDeleteFlag = () =>
  useApi.mutation<{ key: string; reason: string }, { key: string }>(
    (v) => `/staff/flags/${v.key}`,
    {
      method: "DELETE",
      invalidates: [FLAGS],
      toast: { success: "Flag deleted" },
    },
  );

const orgCount = (n: number) => `${n} organization${n === 1 ? "" : "s"}`;

/** A short description of who a flag is on for. */
export const flagReach = (
  f: Pick<FeatureFlag, "enabled" | "rolloutPercent" | "orgs" | "excludedOrgs">,
) => {
  if (!f.enabled) return "Off for everyone";
  const except = f.excludedOrgs.length > 0 ? `, except ${orgCount(f.excludedOrgs.length)}` : "";
  if (f.rolloutPercent >= 100) return `On for everyone${except}`;
  const parts: string[] = [];
  if (f.rolloutPercent > 0) parts.push(`${f.rolloutPercent}% of people`);
  if (f.orgs.length > 0) parts.push(orgCount(f.orgs.length));
  return parts.length ? `On for ${parts.join(" and ")}${except}` : "On, but reaches nobody yet";
};
