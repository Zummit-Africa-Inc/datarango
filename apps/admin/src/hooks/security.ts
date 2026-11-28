"use client";

import { useApi } from "@datarango/api";

/** Platform-wide security settings (`/staff/security`), answered by accounts. */
export interface SecuritySettings {
  staffSessionHours: number;
  staffEmailDomains: string[];
  staffSessionsRevokedAt: string | null;
  signupsOpen: boolean;
  googleSignIn: boolean;
  gitHubSignIn: boolean;
  updatedAt: string | null;
  updatedBy: string | null;
}

export interface SecurityChange {
  id: string;
  at: string;
  summary: string;
  reason: string;
  actor: string | null;
}

export interface SecurityView {
  settings: SecuritySettings;
  limits: { minStaffSessionHours: number; maxStaffSessionHours: number; maxDomains: number };
  /** Fixed in configuration; shown so the page tells the whole story. */
  facts: {
    staffSignIn: "trustaige" | "development";
    staffAccessTokenMinutes: number;
    userSessionDays: number;
    googleConfigured: boolean;
    gitHubConfigured: boolean;
  };
  history: SecurityChange[];
}

export interface SecurityEdit {
  staffSessionHours: number;
  staffEmailDomains: string[];
  signupsOpen: boolean;
  googleSignIn: boolean;
  gitHubSignIn: boolean;
  reason: string;
}

const KEY = ["staff-security"];

export const useSecurity = (enabled = true) =>
  useApi.query<SecurityView>(KEY, "/staff/security", { orgScoped: false, enabled });

export const useUpdateSecurity = () =>
  useApi.mutation<SecurityEdit, SecurityView>("/staff/security", {
    method: "PUT",
    invalidates: [KEY],
    toast: { success: "Security settings saved" },
  });

/** Ends every admin session, the caller's included. */
export const useSignOutAllStaff = () =>
  useApi.mutation<{ reason: string }, SecurityView>("/staff/security/sign-out-all", {
    method: "POST",
    invalidates: [KEY],
  });
