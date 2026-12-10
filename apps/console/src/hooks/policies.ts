import { useTranslations } from "next-intl";
import { useApi } from "@datarango/api";

/**
 * Access policies (IAM-style): reusable allow/deny statements over the
 * permission catalog, attached to roles and members. Mirrors accounts'
 * `OrgPolicyInfo`. A deny always wins; owners are never affected.
 */
export type PolicyEffect = "allow" | "deny";

export interface PolicyStatement {
  effect: PolicyEffect;
  /** Catalog permissions, `org.<area>.*` wildcards, or `*`. */
  actions: string[];
  /** `*` for the whole organization, or `course:<id>`. */
  resources: string[];
}

export type PolicyTargetType = "role" | "member";

export interface PolicyAttachment {
  id: string;
  targetType: PolicyTargetType;
  /** Role name, or the member's user id. */
  target: string;
  createdAt: string;
}

export interface OrgPolicy {
  id: string;
  name: string;
  description: string | null;
  statements: PolicyStatement[];
  attachments: PolicyAttachment[];
  createdAt: string;
  updatedAt: string | null;
}

export interface PolicyInput {
  name: string;
  description: string | null;
  statements: PolicyStatement[];
}

export interface MemberAccess {
  userId: string;
  role: string;
  rolePermissions: string[];
  /** Plain permissions, plus `perm@course:<id>` grants and `-perm@course:<id>` carve-outs. */
  effective: string[];
  policies: { id: string; name: string; via: PolicyTargetType }[];
  ownerExempt: boolean;
}

/** Permissions that can be limited to specific courses; the rest are org-wide only. */
export const COURSE_SCOPED_ACTIONS = [
  "org.courses.manage",
  "org.courses.assign",
  "org.reports.view",
];

export const COURSE_PREFIX = "course:";

const policiesKey = (orgId: string) => ["org-policies", orgId];

export const useOrgPolicies = (orgId: string | null) =>
  useApi.query<OrgPolicy[]>(policiesKey(orgId ?? ""), `/orgs/${orgId}/policies`, {
    enabled: !!orgId,
  });

export const useOrgPolicy = (orgId: string | null, policyId: string | null) =>
  useApi.query<OrgPolicy>(
    [...policiesKey(orgId ?? ""), policyId ?? ""],
    `/orgs/${orgId}/policies/${policyId}`,
    { enabled: !!orgId && !!policyId },
  );

export const useCreatePolicy = (orgId: string) => {
  const t = useTranslations("console.toasts");
  return useApi.mutation<PolicyInput, OrgPolicy>(`/orgs/${orgId}/policies`, {
    invalidates: [policiesKey(orgId)],
    toast: { success: t("policyCreated") },
  });
};

export const useUpdatePolicy = (orgId: string) => {
  const t = useTranslations("console.toasts");
  return useApi.mutation<PolicyInput & { policyId: string }, OrgPolicy>(
    (v) => `/orgs/${orgId}/policies/${v.policyId}`,
    { method: "PUT", invalidates: [policiesKey(orgId)], toast: { success: t("policySaved") } },
  );
};

export const useDeletePolicy = (orgId: string) => {
  const t = useTranslations("console.toasts");
  return useApi.mutation<{ policyId: string }, unknown>(
    (v) => `/orgs/${orgId}/policies/${v.policyId}`,
    {
      method: "DELETE",
      invalidates: [policiesKey(orgId)],
      toast: { success: t("policyDeleted") },
    },
  );
};

export const useAttachPolicy = (orgId: string) => {
  const t = useTranslations("console.toasts");
  return useApi.mutation<
    { policyId: string; targetType: PolicyTargetType; target: string },
    PolicyAttachment
  >((v) => `/orgs/${orgId}/policies/${v.policyId}/attachments`, {
    invalidates: [policiesKey(orgId), ["member-access", orgId]],
    toast: { success: t("policyAttached") },
  });
};

export const useDetachPolicy = (orgId: string) => {
  const t = useTranslations("console.toasts");
  return useApi.mutation<{ policyId: string; attachmentId: string }, unknown>(
    (v) => `/orgs/${orgId}/policies/${v.policyId}/attachments/${v.attachmentId}`,
    {
      method: "DELETE",
      invalidates: [policiesKey(orgId), ["member-access", orgId]],
      toast: { success: t("policyDetached") },
    },
  );
};

export const useMemberAccess = (orgId: string | null, userId: string | null) =>
  useApi.query<MemberAccess>(
    ["member-access", orgId ?? "", userId ?? ""],
    `/orgs/${orgId}/members/${userId}/access`,
    { enabled: !!orgId && !!userId },
  );

/** What a statement covers ("3 actions on 2 courses"), without its allow/deny verb. */
export const useDescribeStatement = () => {
  const t = useTranslations("console.statementSummary");
  return (s: PolicyStatement, courseTitle?: (id: string) => string) => {
    const actions = s.actions.includes("*")
      ? t("everything")
      : s.actions.length === 1
        ? s.actions[0]!
        : t("actions", { count: s.actions.length });
    const where =
      s.resources.length === 0 || s.resources.includes("*")
        ? t("org")
        : s.resources.length === 1
          ? t("onCourse", {
              course: courseTitle?.(s.resources[0]!.slice(COURSE_PREFIX.length)) ?? t("oneCourse"),
            })
          : t("onCourses", { count: s.resources.length });
    return t("summary", { actions, where });
  };
};
