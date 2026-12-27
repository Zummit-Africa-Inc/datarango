"use client";

import { useApi } from "@datarango/api";
import type { StaffPermission } from "@datarango/auth";

/**
 * The admin app's people surface (`/staff/*` on the gateway), answered by
 * accounts: the directory of regular users, staff accounts, and staff roles.
 *
 * Staff accounts live apart from user accounts, each with custom roles built
 * from the permission catalog. Accounts re-reads the acting account's
 * permissions on every call; the pages check the same permissions only to
 * explain themselves instead of showing 403s. Nothing here belongs to an org,
 * so every call is `orgScoped: false`.
 */

/**
 * One catalog entry as accounts serves it (`GET /staff/permissions`): the
 * `module:feature:action` key, its module, and what holding it lets someone
 * do. The catalog lives in Datarango.Shared; nothing here repeats it.
 */
export interface StaffPermissionInfo {
  key: StaffPermission;
  module: string;
  label: string;
}

/**
 * A segregation-of-duties rule: two permissions nobody but the Super admin may
 * hold together, because between them one person could commit fraud alone.
 * Accounts refuses roles, and role assignments, that would break one.
 */
export interface StaffPermissionConflict {
  id: string;
  first: StaffPermission;
  second: StaffPermission;
  reason: string;
}

export interface PermissionCatalog {
  permissions: StaffPermissionInfo[];
  conflicts: StaffPermissionConflict[];
}

/** The rules that `permissions`, held together, break. */
export const conflictsIn = (
  conflicts: StaffPermissionConflict[],
  permissions: Iterable<string>,
) => {
  const held = new Set(permissions);
  return conflicts.filter((c) => held.has(c.first) && held.has(c.second));
};

/** For each permission, the rule that makes it unavailable alongside `selected`, if any. */
export const blockedBy = (conflicts: StaffPermissionConflict[], selected: Iterable<string>) => {
  const held = new Set(selected);
  const out = new Map<string, StaffPermissionConflict>();
  for (const c of conflicts) {
    if (held.has(c.first) && !held.has(c.second)) out.set(c.second, c);
    if (held.has(c.second) && !held.has(c.first)) out.set(c.first, c);
  }
  return out;
};

/** Headings for the role editor's module groups; unknown modules show as named. */
const MODULE_TITLES: Record<string, string> = {
  platform: "Platform",
  users: "Users",
  orgs: "Organisations",
  creator: "Creator content",
  billing: "Billing",
  rewards: "Rewards",
  notifications: "Notifications",
  audit: "Audit",
  flags: "Feature flags",
  security: "Security",
  staff: "Staff",
};

export const moduleTitle = (module: string) =>
  MODULE_TITLES[module] ?? module.charAt(0).toUpperCase() + module.slice(1);

/** An organisation a user belongs to, as the user directory shows it. */
export interface PlatformUserOrg {
  orgId: string;
  name: string;
  role: string;
  active: boolean;
  orgSuspended: boolean;
}

/** Suspended is for a while, banned is until lifted, closed is a deletion that can be undone. */
export type AccountHold = "suspended" | "banned" | "closed";

/** What staff can do to an account. Each needs a reason, kept in its history. */
export type UserAction =
  | "suspend"
  | "ban"
  | "close"
  | "restore"
  | "sign_out"
  | "password_reset"
  | "verify_email"
  | "reset_two_factor";

export interface UserHistoryEntry {
  action: UserAction | "suspension_ended";
  reason: string | null;
  actorId: string | null;
  actorName: string | null;
  at: string;
}

const HOLD_LABEL: Record<AccountHold, string> = {
  suspended: "Suspended",
  banned: "Banned",
  closed: "Deleted",
};

/** "Active", or why the account is out of use. */
export const accountState = (user: Pick<PlatformUser, "deactivatedAt" | "deletedAt" | "hold">) =>
  user.deletedAt ? "Erased" : user.deactivatedAt ? HOLD_LABEL[user.hold ?? "suspended"] : "Active";

export interface PlatformUserProfile {
  phone: string | null;
  location: string | null;
  bio: string | null;
  emailVerifiedAt: string | null;
  termsVersion: string | null;
  termsAcceptedAt: string | null;
  sessionsRevokedAt: string | null;
  /** Their latest student verification, withdrawn ones included. */
  student: {
    status: "pending" | "active" | "withdrawn" | string;
    schoolEmail: string;
    expectedCompletionOn: string;
    completionExtended: boolean;
    startedAt: string;
    verifiedAt: string | null;
    reconfirmedAt: string | null;
    reverifyBy: string | null;
    withdrawnAt: string | null;
  } | null;
}

export interface PlatformUser {
  userId: string;
  email: string;
  displayName: string;
  emailVerified: boolean;
  createdAt: string;
  deactivatedAt: string | null;
  lastSignInAt: string | null;
  hasPassword: boolean;
  /** Linked social sign-ins, e.g. "google". */
  socialLogins: string[];
  mfaEnabled: boolean;
  /** Why a deactivated account is deactivated; null on an active one. */
  hold?: AccountHold | null;
  /** When a suspension ends by itself; null when it waits for staff. */
  suspendedUntil?: string | null;
  /** The account was erased; nothing personal is left. */
  deletedAt?: string | null;
  /** Permanent deletion is scheduled for then and can still be canceled. */
  deletionScheduledFor?: string | null;
  /** What staff did to this account, newest first. Only on the single-user read. */
  history?: UserHistoryEntry[] | null;
  avatarUrl?: string | null;
  /** What they filled in or agreed to. Only on the single-user read. */
  profile?: PlatformUserProfile | null;
  /** "organisation" when they hold an active membership in any org. */
  kind: "individual" | "organisation";
  orgs: PlatformUserOrg[];
}

const ADMIN_ROLES = new Set(["owner", "admin"]);

/** The organizations they own or administer, current ones only. */
export const orgsRunBy = (user: Pick<PlatformUser, "orgs">) =>
  user.orgs.filter((o) => o.active && ADMIN_ROLES.has(o.role));

export type UserStatusFilter = "" | "active" | "suspended" | "unverified";

/** How the directory splits user accounts. Staff accounts are separate altogether. */
export type UserType = "learner" | "org_admin";

/** An independent creator, from learning: their courses and how many enrolments they have. */
export interface PlatformCreator {
  creatorId: string;
  /** Their public creator name, when they've set up a profile. */
  displayName: string | null;
  headline: string | null;
  courses: number;
  published: number;
  inReview: number;
  drafts: number;
  enrolments: number;
  since: string | null;
  lastActiveAt: string | null;
}

export const usePlatformCreators = (options: {
  query?: string;
  page?: number;
  pageSize?: number;
}) =>
  useApi.query<{ items: PlatformCreator[]; total: number; page: number; pageSize: number }>(
    [
      "staff-creators",
      options.query ?? "",
      String(options.page ?? 1),
      String(options.pageSize ?? 25),
    ],
    "/staff/creators",
    {
      orgScoped: false,
      params: { q: options.query || undefined, page: options.page, pageSize: options.pageSize },
    },
  );

/** "Password, Google". */
export const signInMethods = (user: PlatformUser) => {
  const methods = [
    ...(user.hasPassword ? ["Password"] : []),
    ...user.socialLogins.map((p) => p.charAt(0).toUpperCase() + p.slice(1)),
  ];
  return methods.join(", ") || "None";
};

export interface PlatformUserPage {
  items: PlatformUser[];
  total: number;
  page: number;
  pageSize: number;
}

export type StaffStatus = "active" | "invited" | "deactivated";

export interface StaffRoleRef {
  id: string;
  name: string;
}

export interface StaffAccount {
  id: string;
  email: string;
  displayName: string;
  /** Profile photo link, if set. */
  avatarUrl?: string | null;
  status: StaffStatus;
  createdAt: string;
  lastSignInAt: string | null;
  roles: StaffRoleRef[];
  /** Ids of segregation-of-duties rules their roles break between them (set before the rule existed). */
  conflicts: string[];
  /** Set by staff managers. */
  jobTitle: string | null;
  /** Set by staff managers. */
  department: string | null;
  /** Theirs to set. */
  phone: string | null;
  /** IANA zone, theirs to set, e.g. "Africa/Lagos". */
  timeZone: string | null;
  /** Bound to a Trustaige identity (has signed in at least once). */
  trustaigeLinked: boolean;
  isSuperAdmin: boolean;
  permissionCount: number;
  invitedBy: { id: string; name: string } | null;
  updatedAt: string | null;
  emailChangedAt: string | null;
  deactivatedAt: string | null;
}

/** The signed-in staff member's own account (`GET /staff/me`). */
export interface StaffMe {
  account: StaffAccount;
  permissions: string[];
  /** How long an admin session lasts (System › Security). */
  sessionHours: number;
  /** Their last "sign out everywhere", if any. */
  sessionsRevokedAt: string | null;
  /** Only a Super admin changes an email, their own included. */
  canChangeOwnEmail: boolean;
}

export interface StaffProfileEdit {
  accountId: string;
  displayName: string;
  jobTitle: string | null;
  department: string | null;
  phone: string | null;
  timeZone: string | null;
  /** Applied only for a Super admin; null leaves it. */
  email: string | null;
}

export interface StaffRole {
  id: string;
  name: string;
  description: string;
  isSystem: boolean;
  permissions: string[];
  memberCount: number;
  /** Ids of segregation-of-duties rules this role breaks (saved before the rule existed). */
  conflicts: string[];
}

/** The account, plus the admin sign-in link the invite email carries. */
export interface StaffInvite {
  account: StaffAccount;
  inviteLink: string;
}

const USERS = ["staff-users"];
const ACCOUNTS = ["staff-accounts"];
const ROLES = ["staff-roles"];
const ME = ["staff-me"];

export const USERS_PATH = "/staff/users";

export interface PlatformUserFilters {
  query?: string;
  status?: UserStatusFilter;
  /** Learners (no owner or admin role in any org) or org admins; omitted for everyone. */
  type?: UserType;
  page?: number;
  pageSize?: number;
  /** Only these users (up to 100), e.g. to name the rows of another list. */
  ids?: string[];
  /** Server sort key, "-" first for descending: name, email, createdAt, lastSignInAt. */
  sort?: string;
  /** Joined on or after / on or before (yyyy-mm-dd). */
  from?: string;
  to?: string;
}

/** Query params of the user directory, shared by the list and its CSV export. */
export const platformUserParams = (options: PlatformUserFilters) => ({
  q: options.query || undefined,
  status: options.status || undefined,
  type: options.type,
  ids: options.ids?.length ? options.ids.join(",") : undefined,
  page: options.page,
  pageSize: options.pageSize,
  sort: options.sort,
  from: options.from,
  to: options.to,
});

export const usePlatformUsers = (options: PlatformUserFilters & { enabled?: boolean } = {}) => {
  const params = platformUserParams(options);
  return useApi.query<PlatformUserPage>([...USERS, JSON.stringify(params)], USERS_PATH, {
    orgScoped: false,
    enabled: options.enabled,
    params,
    keepPrevious: true,
  });
};

export const usePlatformUser = (userId: string) =>
  useApi.query<PlatformUser>([...USERS, "one", userId], `/staff/users/${userId}`, {
    orgScoped: false,
    enabled: !!userId,
  });

/** Staff can't create users, set a password or verify an email: those go to the person's inbox. */
export const useUserAction = () =>
  useApi.mutation<
    { userId: string; action: UserAction; reason: string; until?: string },
    PlatformUser
  >((v) => `/staff/users/${v.userId}/actions`, {
    invalidates: [USERS],
    toast: { success: "Account updated" },
  });

/** Erases the person's data for good: after the grace period, or at the next sweep. */
export const useRequestUserDeletion = () =>
  useApi.mutation<{ userId: string; reason: string; immediate: boolean }, unknown>(
    (v) => `/staff/users/${v.userId}/deletion`,
    { invalidates: [USERS], toast: { success: "Permanent deletion scheduled" } },
  );

export const useCancelUserDeletion = () =>
  useApi.mutation<{ userId: string }, unknown>((v) => `/staff/users/${v.userId}/deletion`, {
    method: "DELETE",
    invalidates: [USERS],
    toast: { success: "Permanent deletion canceled" },
  });

export const useStaffAccounts = (enabled = true) =>
  useApi.query<StaffAccount[]>(ACCOUNTS, "/staff/accounts", { orgScoped: false, enabled });

export const useStaffRoles = (enabled = true) =>
  useApi.query<StaffRole[]>(ROLES, "/staff/roles", { orgScoped: false, enabled });

export const usePermissionCatalog = () =>
  useApi.query<PermissionCatalog>(["staff-permissions"], "/staff/permissions", {
    orgScoped: false,
    staleTime: Infinity,
  });

/** Label for a permission key from the catalog, or the key itself while it loads. */
export const usePermissionLabel = () => {
  const { data } = usePermissionCatalog();
  const labels = new Map((data?.permissions ?? []).map((p) => [p.key as string, p.label]));
  return (key: string) => labels.get(key) ?? key;
};

export const useInviteStaff = () =>
  useApi.mutation<{ email: string; displayName: string; roleIds: string[] }, StaffInvite>(
    "/staff/accounts",
    { method: "POST", invalidates: [ACCOUNTS, ROLES], toast: { success: "Invite sent" } },
  );

export const useResendInvite = () =>
  useApi.mutation<{ accountId: string }, StaffInvite>(
    (v) => `/staff/accounts/${v.accountId}/resend-invite`,
    { method: "POST", invalidates: [ACCOUNTS], toast: { success: "New invite sent" } },
  );

export const useSetStaffRoles = () =>
  useApi.mutation<{ accountId: string; roleIds: string[] }, StaffAccount>(
    (v) => `/staff/accounts/${v.accountId}/roles`,
    { method: "PUT", invalidates: [ACCOUNTS, ROLES], toast: { success: "Roles saved" } },
  );

export const useSetStaffActive = () =>
  useApi.mutation<{ accountId: string; active: boolean }, StaffAccount>(
    (v) => `/staff/accounts/${v.accountId}/active`,
    { method: "PUT", invalidates: [ACCOUNTS], toast: { success: "Account updated" } },
  );

/** A staff member's details. The email changes only when a Super admin sends it. */
export const useUpdateStaffAccount = () =>
  useApi.mutation<StaffProfileEdit, StaffAccount>((v) => `/staff/accounts/${v.accountId}`, {
    method: "PUT",
    invalidates: [ACCOUNTS, ME],
    toast: { success: "Details saved" },
  });

export const useStaffMe = () => useApi.query<StaffMe>(ME, "/staff/me", { orgScoped: false });

/** Your own name, phone and time zone. Never the email, title or department. */
export const useUpdateMe = () =>
  useApi.mutation<
    { displayName: string; phone: string | null; timeZone: string | null; avatarUrl?: string },
    StaffMe
  >("/staff/me", {
    method: "PUT",
    invalidates: [ME, ACCOUNTS],
    toast: { success: "Profile saved" },
  });

/** Ends every admin session of yours, this one included. */
export const useSignOutEverywhere = () =>
  useApi.mutation<Record<string, never>, StaffMe>("/staff/me/sign-out-everywhere", {
    method: "POST",
    invalidates: [ME],
  });

/** Local time in a zone, e.g. "14:05", or null for no or unknown zone. */
export const localTime = (timeZone: string | null, now = new Date()) => {
  if (!timeZone) return null;
  try {
    return now.toLocaleTimeString(undefined, { timeZone, hour: "2-digit", minute: "2-digit" });
  } catch {
    return null;
  }
};

/** Zones offered in pickers: the browser's list where supported. */
export const timeZones = (): string[] => {
  const intl = Intl as unknown as { supportedValuesOf?: (key: string) => string[] };
  return intl.supportedValuesOf?.("timeZone") ?? ["Africa/Lagos", "Europe/London", "UTC"];
};

export const useCreateRole = () =>
  useApi.mutation<{ name: string; description: string; permissions: string[] }, StaffRole>(
    "/staff/roles",
    { method: "POST", invalidates: [ROLES], toast: { success: "Role created" } },
  );

export const useUpdateRole = () =>
  useApi.mutation<
    { roleId: string; name: string; description: string; permissions: string[] },
    StaffRole
  >((v) => `/staff/roles/${v.roleId}`, {
    method: "PUT",
    invalidates: [ROLES, ACCOUNTS],
    toast: { success: "Role saved" },
  });

export const useDeleteRole = () =>
  useApi.mutation<{ roleId: string }, boolean>((v) => `/staff/roles/${v.roleId}`, {
    method: "DELETE",
    invalidates: [ROLES],
    toast: { success: "Role deleted" },
  });

// ── Creator invitations ─────────────────────────────────────────────────────

const CREATOR_INVITES = ["staff-creator-invites"];
const CREATOR_APPLICATIONS = ["staff-creator-applications"];

export type CreatorInviteStatus = "pending" | "accepted" | "expired" | "revoked";

export interface CreatorInvite {
  id: string;
  email: string;
  name: string | null;
  status: CreatorInviteStatus;
  createdAt: string;
  expiresAt: string;
  lastSentAt: string;
  sendCount: number;
  acceptedAt: string | null;
  acceptedUserId: string | null;
  invitedByName: string | null;
}

export const useCreatorInvites = (options: {
  status?: CreatorInviteStatus;
  query?: string;
  page?: number;
  pageSize?: number;
}) =>
  useApi.query<{ items: CreatorInvite[]; total: number; page: number; pageSize: number }>(
    [...CREATOR_INVITES, options.status ?? "all", options.query ?? "", options.page ?? 1],
    "/staff/creators/invites",
    {
      orgScoped: false,
      params: {
        status: options.status,
        q: options.query || undefined,
        page: options.page ?? 1,
        pageSize: options.pageSize ?? 25,
      },
    },
  );

/** Invite someone to become a creator. Accepting the email activates them, with welcome tokens. */
export const useInviteCreator = () =>
  useApi.mutation<{ email: string; name?: string }, CreatorInvite>("/staff/creators/invites", {
    // Inviting an address also answers its application, if it sent one.
    invalidates: [CREATOR_INVITES, CREATOR_APPLICATIONS],
    toast: { success: "Invitation sent" },
  });

export const useResendCreatorInvite = () =>
  useApi.mutation<{ inviteId: string }, CreatorInvite>(
    (v) => `/staff/creators/invites/${v.inviteId}/resend`,
    { invalidates: [CREATOR_INVITES], toast: { success: "Invitation sent again" } },
  );

export const useRevokeCreatorInvite = () =>
  useApi.mutation<{ inviteId: string }, CreatorInvite>(
    (v) => `/staff/creators/invites/${v.inviteId}/revoke`,
    { invalidates: [CREATOR_INVITES], toast: { success: "Invitation withdrawn" } },
  );

// ── Creator applications ────────────────────────────────────────────────────

export type CreatorApplicationStatus = "pending" | "invited" | "declined";

export interface CreatorApplication {
  id: string;
  name: string;
  email: string;
  topics: string;
  experience: string;
  link: string | null;
  status: CreatorApplicationStatus;
  createdAt: string;
  reviewedAt: string | null;
  reviewedByName: string | null;
  declineReason: string | null;
  /** The address already has an account, so it can't be invited. */
  emailInUse: boolean;
}

export const useCreatorApplications = (options: {
  status?: CreatorApplicationStatus;
  query?: string;
  page?: number;
  pageSize?: number;
  enabled?: boolean;
}) =>
  useApi.query<{ items: CreatorApplication[]; total: number; pending: number }>(
    [
      ...CREATOR_APPLICATIONS,
      options.status ?? "all",
      options.query ?? "",
      options.page ?? 1,
      options.pageSize ?? 25,
    ],
    "/staff/creators/applications",
    {
      orgScoped: false,
      enabled: options.enabled,
      params: {
        status: options.status,
        q: options.query || undefined,
        page: options.page ?? 1,
        pageSize: options.pageSize ?? 25,
      },
    },
  );

/** Accept: emails the applicant their creator invitation. */
export const useInviteApplicant = () =>
  useApi.mutation<{ applicationId: string }, CreatorInvite>(
    (v) => `/staff/creators/applications/${v.applicationId}/invite`,
    {
      invalidates: [CREATOR_APPLICATIONS, CREATOR_INVITES],
      toast: { success: "Invitation sent" },
    },
  );

export const useDeclineApplication = () =>
  useApi.mutation<{ applicationId: string; reason: string }, boolean>(
    (v) => `/staff/creators/applications/${v.applicationId}/decline`,
    { invalidates: [CREATOR_APPLICATIONS], toast: { success: "Application declined" } },
  );
