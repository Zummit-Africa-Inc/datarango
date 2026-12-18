"use client";

import { useTranslations } from "next-intl";
import { useApi } from "@datarango/api";
import {
  ORG_NAME_MAX,
  ORG_NAME_MIN,
  normalizeOrgName,
  orgNameKey,
  orgNameStatus,
  useDebounce,
  type OrgNameCheck,
} from "@datarango/ui";

/** One org the caller belongs to (mirrors accounts' OrgSummary). */
export interface OrgSummary {
  id: string;
  name: string;
  slug: string;
  role: string;
  /** The caller's effective permissions in this org, resolved by accounts. */
  permissions?: string[] | null;
  logoUrl?: string | null;
  primaryColor?: string | null;
  secondaryColor?: string | null;
}

/**
 * A member row (mirrors accounts' `OrgMemberView`).
 *
 * `displayName`/`email` are resolved from identity through `IUserDirectory`
 * *after* the `org.members.view` gate, and only for ids that came out of this
 * org's memberships — so this is never a way to probe for users outside it.
 * Both are null when identity has no such user, which the UI renders as the
 * short id rather than inventing a name.
 */
export interface OrgMember {
  userId: string;
  role: string;
  joinedAt: string;
  /** Still a member (not removed). A suspended member is still active. */
  active: boolean;
  /** Suspended: still a member, but with no access until restored. */
  suspended: boolean;
  displayName: string | null;
  email: string | null;
  suspendedAt?: string | null;
  removedAt?: string | null;
  policyAcceptedAt?: string | null;
}

export type MemberStatus = "active" | "suspended" | "removed";

export const memberStatus = (member: OrgMember): MemberStatus =>
  !member.active ? "removed" : member.suspended ? "suspended" : "active";

/** How to name a member in the UI, falling back to a short id. */
export const memberLabel = (member: OrgMember) =>
  member.displayName?.trim() || member.email || `${member.userId.slice(0, 8)}…`;

/** A role in the catalog (built-in or custom) with its permission set. */
export interface OrgRole {
  id: string;
  name: string;
  permissions: string[];
  builtIn: boolean;
}

export interface InviteInfo {
  id: string;
  email: string;
  role: string;
  token: string;
  expiresAt: string;
  /** The link to share by hand. */
  acceptUrl: string | null;
  /** Whether we emailed it (the org's notification setting). */
  emailed: boolean;
}

/** A pending invitation as the members screen lists it. No token: the link is the invitee's. */
export interface PendingInvite {
  id: string;
  email: string;
  role: string;
  createdAt: string;
  expiresAt: string;
  expired: boolean;
  invitedBy: string | null;
}

/** The orgs the signed-in user belongs to (user-scoped — not org-scoped cache). */
export const useMyOrgs = ({ enabled = true }: { enabled?: boolean } = {}) =>
  useApi.query<OrgSummary[]>(["orgs"], "/orgs", { orgScoped: false, enabled });

/**
 * Checks an organization name against every other org while it is typed
 * (debounced). Names are the same when they slugify the same, so
 * "LAGOS DATA SCHOOL" and "lagos data school" clash. `currentName` is the
 * org's own name when renaming, which it may keep or re-case.
 */
export const useOrgNameCheck = (
  name: string,
  options: { orgId?: string; currentName?: string } = {},
) => {
  const debounced = useDebounce(normalizeOrgName(name), 350);
  const skip =
    debounced.length < ORG_NAME_MIN ||
    debounced.length > ORG_NAME_MAX ||
    (options.currentName !== undefined &&
      orgNameKey(options.currentName) === orgNameKey(debounced));
  const { data, isFetching } = useApi.query<OrgNameCheck>(
    ["org-name-check", orgNameKey(debounced), options.orgId ?? ""],
    "/orgs/name-check",
    { orgScoped: false, enabled: !skip, params: { name: debounced, orgId: options.orgId } },
  );
  return orgNameStatus({
    name,
    currentName: options.currentName,
    checked: data,
    checkedFor: data?.name ?? "",
    loading: isFetching,
  });
};

export const useCreateOrg = () => {
  const t = useTranslations("console.toasts");
  return useApi.mutation<{ name: string }, OrgSummary>("/orgs", {
    invalidates: [["orgs"]],
    toast: { success: t("orgCreated") },
  });
};

export const useOrgMembers = (orgId: string | null) =>
  useApi.query<OrgMember[]>(["org-members", orgId ?? ""], `/orgs/${orgId}/members`, {
    enabled: !!orgId,
  });

export const useOrgRoles = (orgId: string | null) =>
  useApi.query<OrgRole[]>(["org-roles", orgId ?? ""], `/orgs/${orgId}/roles`, {
    enabled: !!orgId,
  });

/**
 * The permission catalog — every permission a custom role can be built from.
 *
 * Fetched rather than hardcoded on purpose. `OrgPermissions.All` is the single
 * source of truth server-side, and a duplicated frontend list silently stops
 * offering whatever gets added to it next. The catalog is identical for every
 * caller, so this is not org-scoped.
 */
export const useOrgPermissionCatalog = () =>
  useApi.query<{ permissions: string[] }>(["org-permission-catalog"], "/orgs/permissions", {
    orgScoped: false,
    // It changes only when the platform ships a new permission.
    staleTime: 60 * 60 * 1000,
  });

export interface RoleInput {
  name: string;
  permissions: string[];
}

export const useCreateRole = (orgId: string) => {
  const t = useTranslations("console.toasts");
  return useApi.mutation<RoleInput, OrgRole>(`/orgs/${orgId}/roles`, {
    invalidates: [["org-roles", orgId]],
    toast: { success: t("roleCreated") },
  });
};

/** Set-only: the permission list sent replaces the stored one wholesale. */
export const useUpdateRole = (orgId: string) => {
  const t = useTranslations("console.toasts");
  return useApi.mutation<RoleInput & { roleId: string }, OrgRole>(
    (v) => `/orgs/${orgId}/roles/${v.roleId}`,
    { method: "PUT", invalidates: [["org-roles", orgId]], toast: { success: t("roleUpdated") } },
  );
};

/**
 * Deleting a role is **refused while anyone still holds it**
 * (`org.role_in_use` — "Reassign members off this role before deleting it"), so
 * the screen disables the control and says why rather than offering a click the
 * server will reject. That refusal is the right one: a membership resolves by
 * role *name*, so deleting a role out from under its holders would leave them
 * on a name that resolves to no permissions at all.
 */
export const useDeleteRole = (orgId: string) => {
  const t = useTranslations("console.toasts");
  return useApi.mutation<{ roleId: string }, unknown>((v) => `/orgs/${orgId}/roles/${v.roleId}`, {
    method: "DELETE",
    invalidates: [
      ["org-roles", orgId],
      ["org-members", orgId],
    ],
    toast: { success: t("roleDeleted") },
  });
};

/**
 * Human-readable labels for the catalog.
 *
 * Deliberately a lookup with a **fallback that derives from the string**, not an
 * exhaustive `Record`: a new server-side permission must render as something
 * readable the day it ships, not as a blank row or a type error.
 */
export const usePermissionLabel = () => {
  const t = useTranslations("console.permissions");
  return (permission: string) => {
    const key = permission.replace(/^org\./, "");
    return t.has(key as "members.view")
      ? t(key as "members.view")
      : key.replace(/\./g, " ").replace(/^./, (c) => c.toUpperCase());
  };
};

/** The title of a permission group ("members"), falling back to the group's own name. */
export const useGroupTitle = () => {
  const t = useTranslations("console.permissionGroups");
  return (group: string) =>
    t.has(group as "members")
      ? t(group as "members")
      : group.charAt(0).toUpperCase() + group.slice(1);
};

/** The group a permission belongs to, taken from its own namespace. */
export const permissionGroup = (permission: string) => permission.split(".")[1] ?? "other";

const invitesKey = (orgId: string) => ["org-invites", orgId];

/** The success message depends on whether it was emailed, so the dialog says it. */
export const useInviteMember = (orgId: string) =>
  useApi.mutation<{ email: string; role: string }, InviteInfo>(`/orgs/${orgId}/invites`, {
    invalidates: [["org-members", orgId], invitesKey(orgId)],
  });

export interface BulkInviteResult {
  invited: number;
  skipped: number;
  failed: number;
  /** One per uploaded line, in order: invited, skipped (with why) or error (with why). */
  rows: {
    email: string;
    role: string;
    status: "invited" | "skipped" | "error";
    detail: string | null;
  }[];
}

/** Invites up to 500 people in one request; each line is checked and reported on its own. */
export const useBulkInvite = (orgId: string) =>
  useApi.mutation<{ invites: { email: string; role: string }[] }, BulkInviteResult>(
    `/orgs/${orgId}/invites/bulk`,
    { invalidates: [["org-members", orgId], invitesKey(orgId)], toast: { error: false } },
  );

export const useOrgInvites = (orgId: string | null) =>
  useApi.query<PendingInvite[]>(invitesKey(orgId ?? ""), `/orgs/${orgId}/invites`, {
    enabled: !!orgId,
  });

export const useRevokeInvite = (orgId: string) => {
  const t = useTranslations("console.toasts");
  return useApi.mutation<{ inviteId: string }, unknown>(
    (v) => `/orgs/${orgId}/invites/${v.inviteId}`,
    {
      method: "DELETE",
      invalidates: [invitesKey(orgId)],
      toast: { success: t("inviteRevoked") },
    },
  );
};

/** A fresh link and expiry; the old link stops working. */
export const useResendInvite = (orgId: string) => {
  const t = useTranslations("console.toasts");
  return useApi.mutation<{ inviteId: string }, InviteInfo>(
    (v) => `/orgs/${orgId}/invites/${v.inviteId}/resend`,
    { invalidates: [invitesKey(orgId)], toast: { success: t("inviteResent") } },
  );
};

/* -------------------------------- settings -------------------------------- */

export interface OrgGeneralSettings {
  name: string;
  website: string | null;
  industry: string | null;
  size: string | null;
  country: string | null;
  billingEmail: string | null;
  phone: string | null;
  address: string | null;
  taxId: string | null;
}

export interface OrgBrandingSettings {
  logoUrl: string | null;
  primaryColor: string | null;
  secondaryColor: string | null;
}

export interface OrgSecuritySettings {
  invitesVerifiedDomainsOnly: boolean;
  inviteExpiryDays: number;
  requireSso: boolean;
}

export interface OrgNotificationSettings {
  sendInviteEmails: boolean;
  notifyAdminsOnJoin: boolean;
  notifyAdminsOnLeave: boolean;
  notifyMemberOnRoleChange: boolean;
}

export interface OrgPolicySettings {
  policyText: string | null;
  policyUrl: string | null;
  requirePolicyAcceptance: boolean;
}

export interface OrgCourseSettings {
  allowPlatformCourses: boolean;
}

export interface OrgSettingsFacts {
  slug: string;
  createdAt: string;
  ssoEnabled: boolean;
  verifiedDomains: number;
  activeMembers: number;
  membersAcceptedPolicy: number;
  policyUpdatedAt: string | null;
  updatedAt: string | null;
  updatedBy: string | null;
  minInviteExpiryDays: number;
  maxInviteExpiryDays: number;
}

export interface OrgSettings {
  general: OrgGeneralSettings;
  branding: OrgBrandingSettings;
  security: OrgSecuritySettings;
  notifications: OrgNotificationSettings;
  policy: OrgPolicySettings;
  courses: OrgCourseSettings;
  facts: OrgSettingsFacts;
}

/** A change to one or more sections; sections left out are kept. */
export type OrgSettingsEdit = Partial<Omit<OrgSettings, "facts">>;

const settingsKey = (orgId: string) => ["org-settings", orgId];

export const useOrgSettings = (orgId: string | null) =>
  useApi.query<OrgSettings>(settingsKey(orgId ?? ""), `/orgs/${orgId}/settings`, {
    enabled: !!orgId,
  });

export const useUpdateOrgSettings = (orgId: string) => {
  const t = useTranslations("console.toasts");
  return useApi.mutation<OrgSettingsEdit, OrgSettings>(`/orgs/${orgId}/settings`, {
    method: "PUT",
    // The org list carries the name and branding the shell shows.
    invalidates: [settingsKey(orgId), ["orgs"]],
    toast: { success: t("settingsSaved") },
  });
};

/** One member, for their own page. Needs `org.members.view`, like the list. */
export const useOrgMember = (orgId: string | null, userId: string | null) =>
  useApi.query<OrgMember>(
    ["org-member", orgId ?? "", userId ?? ""],
    `/orgs/${orgId}/members/${userId}`,
    {
      enabled: !!orgId && !!userId,
    },
  );

// Every member write refreshes the list, the member's page and their access view.
const memberKeys = (orgId: string) => [
  ["org-members", orgId],
  ["org-member", orgId],
  ["member-access", orgId],
];

/** Needs `org.members.manage`. */
export const useChangeMemberRole = (orgId: string) => {
  const t = useTranslations("console.toasts");
  return useApi.mutation<{ targetUserId: string; role: string }, OrgMember>(
    (v) => `/orgs/${orgId}/members/${v.targetUserId}/role`,
    { method: "PUT", invalidates: memberKeys(orgId), toast: { success: t("roleUpdated") } },
  );
};

/** Needs `org.members.suspend`. */
export const useSuspendMember = (orgId: string) => {
  const t = useTranslations("console.toasts");
  return useApi.mutation<{ targetUserId: string }, unknown>(
    (v) => `/orgs/${orgId}/members/${v.targetUserId}/suspend`,
    { invalidates: memberKeys(orgId), toast: { success: t("memberSuspended") } },
  );
};

/** Needs `org.members.suspend`. */
export const useRestoreMember = (orgId: string) => {
  const t = useTranslations("console.toasts");
  return useApi.mutation<{ targetUserId: string }, unknown>(
    (v) => `/orgs/${orgId}/members/${v.targetUserId}/restore`,
    { invalidates: memberKeys(orgId), toast: { success: t("memberRestored") } },
  );
};

/** Needs `org.members.delete`. */
export const useDeactivateMember = (orgId: string) => {
  const t = useTranslations("console.toasts");
  return useApi.mutation<{ targetUserId: string }, unknown>(
    (v) => `/orgs/${orgId}/members/${v.targetUserId}`,
    {
      method: "DELETE",
      invalidates: memberKeys(orgId),
      toast: { success: t("memberRemoved") },
    },
  );
};
