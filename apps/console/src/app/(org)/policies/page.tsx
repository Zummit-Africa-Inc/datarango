"use client";

import { useTranslations } from "next-intl";
import { Check, ShieldCheck, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";

import { useActiveOrg, usePermission } from "@datarango/auth";
import {
  Badge,
  Button,
  ListToolbar,
  PageLayout,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@datarango/ui";

import {
  FormSection,
  Notice,
  Permission,
  matches,
  useFormatRelative,
  useRoleLabel,
} from "@/components/console-ui";
import { useCourseTitles } from "@/hooks/course-titles";
import { memberLabel, useOrgMembers, usePermissionLabel } from "@/hooks/orgs";
import {
  COURSE_PREFIX,
  useDescribeStatement,
  useMemberAccess,
  useOrgPolicies,
  type OrgPolicy,
} from "@/hooks/policies";

/**
 * Access policies: reusable allow/deny statements attached to roles and
 * members, on top of what their role grants. Includes a checker that shows a
 * member's effective access and which policies shaped it.
 */
export default function PoliciesPage() {
  const router = useRouter();
  const { activeOrgId } = useActiveOrg();
  const t = useTranslations("console.policies");
  const formatRelative = useFormatRelative();
  const canManage = usePermission("org.roles.manage");
  const canView = usePermission("org.members.view");
  const { data: policies, isLoading } = useOrgPolicies(canView ? activeOrgId : null);
  const titles = useCourseTitles(activeOrgId);
  const [search, setSearch] = useState("");
  const [effect, setEffect] = useState<string[]>([]);

  if (!activeOrgId || !canView) {
    return (
      <PageLayout title={t("title")}>
        <Notice
          title={t("cantSee")}
          body={t.rich("viewNeeds", { p: () => <Permission name="org.members.view" /> })}
        />
      </PageLayout>
    );
  }

  const courseTitle = (id: string) => titles.get(id) ?? t("aCourse");
  const rows = (policies ?? []).filter(
    (p) =>
      matches(search, p.name, p.description) &&
      (effect.length === 0 || p.statements.some((s) => effect.includes(s.effect))),
  );

  return (
    <PageLayout
      title={t("title")}
      subtitle={t("subtitle")}
      actions={
        canManage
          ? [
              <Button key="new" asChild>
                <Link href="/policies/new">{t("new")}</Link>
              </Button>,
            ]
          : []
      }
    >
      {!canManage && (
        <p className="text-muted-foreground text-sm">
          {t.rich("readOnly", { p: () => <Permission name="org.roles.manage" /> })}
        </p>
      )}

      <ListToolbar
        search={{ value: search, onChange: setSearch, placeholder: t("search") }}
        filters={[
          {
            key: "effect",
            label: t("contains"),
            options: [
              { value: "allow", label: t("allowStatements") },
              { value: "deny", label: t("denyStatements") },
            ],
            value: effect,
            multiple: true,
            onChange: setEffect,
          },
        ]}
      />

      {isLoading ? (
        <Skeleton skeleton="table" rows={4} columns={4} />
      ) : (policies ?? []).length === 0 ? (
        <Notice
          icon={<ShieldCheck className="text-muted-foreground mx-auto size-8" strokeWidth={1.5} />}
          title={t("none")}
          body={
            canManage
              ? t.rich("noneManage", {
                  link: (chunks) => (
                    <Link href="/policies/new" className="text-ink underline underline-offset-2">
                      {chunks}
                    </Link>
                  ),
                })
              : t("noneView")
          }
        />
      ) : rows.length === 0 ? (
        <Notice title={t("noMatch")} body={t("noMatchHint")} />
      ) : (
        <div className="border-hairline bg-card overflow-x-auto rounded-xs border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="min-w-56">{t("policy")}</TableHead>
                <TableHead className="min-w-64">{t("statements")}</TableHead>
                <TableHead>{t("attachedTo")}</TableHead>
                <TableHead>{t("updated")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((p) => (
                <TableRow
                  key={p.id}
                  className="cursor-pointer"
                  onClick={() => router.push(`/policies/${p.id}`)}
                >
                  <TableCell>
                    <Link href={`/policies/${p.id}`} className="text-ink font-medium">
                      {p.name}
                    </Link>
                    {p.description && (
                      <p className="text-muted-foreground text-xs">{p.description}</p>
                    )}
                  </TableCell>
                  <TableCell className="text-sm">
                    <StatementSummary policy={p} courseTitle={courseTitle} />
                  </TableCell>
                  <TableCell className="text-muted-foreground text-sm whitespace-nowrap">
                    <AttachedSummary policy={p} />
                  </TableCell>
                  <TableCell className="text-muted-foreground text-sm whitespace-nowrap">
                    {formatRelative(p.updatedAt ?? p.createdAt)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      <AccessChecker orgId={activeOrgId} courseTitle={courseTitle} />
    </PageLayout>
  );
}

const AttachedSummary = ({ policy }: { policy: OrgPolicy }) => {
  const t = useTranslations("console.policies");
  const roles = policy.attachments.filter((a) => a.targetType === "role").length;
  const members = policy.attachments.length - roles;
  if (roles + members === 0) return <>{t("notAttached")}</>;
  return (
    <>
      {[roles && t("roleCount", { count: roles }), members && t("memberCount", { count: members })]
        .filter(Boolean)
        .join(" · ")}
    </>
  );
};

const StatementSummary = ({
  policy,
  courseTitle,
}: {
  policy: OrgPolicy;
  courseTitle: (id: string) => string;
}) => {
  const t = useTranslations("console.policies");
  const describeStatement = useDescribeStatement();
  const [first, ...rest] = policy.statements;
  if (!first) return null;
  return (
    <span className="flex flex-wrap items-center gap-1.5">
      <Badge tone={first.effect === "deny" ? "danger" : "success"} appearance="soft">
        {first.effect === "deny" ? t("deny") : t("allow")}
      </Badge>
      <span className="text-ink">{describeStatement(first, courseTitle)}</span>
      {rest.length > 0 && (
        <span className="text-muted-foreground">{t("more", { count: rest.length })}</span>
      )}
    </span>
  );
};

/** Pick a member; see what they can do and why. */
const AccessChecker = ({
  orgId,
  courseTitle,
}: {
  orgId: string;
  courseTitle: (id: string) => string;
}) => {
  const t = useTranslations("console.policies.checker");
  const roleLabel = useRoleLabel();
  const permissionLabel = usePermissionLabel();
  const { data: members } = useOrgMembers(orgId);
  const [userId, setUserId] = useState<string>("");
  const { data: access, isLoading } = useMemberAccess(orgId, userId || null);

  const active = useMemo(() => (members ?? []).filter((m) => m.active), [members]);

  const parsed = useMemo(() => {
    if (!access) return null;
    const plain = access.effective.filter((p) => !p.includes("@"));
    const grants = access.effective.filter((p) => !p.startsWith("-") && p.includes("@"));
    const carved = access.effective.filter((p) => p.startsWith("-"));
    const added = plain.filter((p) => !access.rolePermissions.includes(p));
    const removed = access.rolePermissions.filter((p) => !plain.includes(p));
    return { plain, grants, carved, added, removed };
  }, [access]);

  const scoped = (s: string) => {
    const [perm, resource] = s.replace(/^-/, "").split("@");
    const course = resource?.startsWith(COURSE_PREFIX)
      ? courseTitle(resource.slice(COURSE_PREFIX.length))
      : resource;
    return { perm: perm!, course: course ?? "" };
  };

  return (
    <FormSection title={t("title")} cols={1} description={t("description")}>
      <div className="max-w-sm">
        <Select value={userId} onValueChange={setUserId}>
          <SelectTrigger className="w-full" aria-label={t("member")}>
            <SelectValue placeholder={t("choose")} />
          </SelectTrigger>
          <SelectContent>
            {active.map((m) => (
              <SelectItem key={m.userId} value={m.userId}>
                {memberLabel(m)} · {roleLabel(m.role)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {userId && (isLoading || !access || !parsed) ? (
        <Skeleton skeleton="table" rows={3} columns={2} />
      ) : access && parsed ? (
        <div className="space-y-4">
          <p className="text-sm">
            {t.rich(
              access.ownerExempt
                ? "roleOwner"
                : access.policies.length === 0
                  ? "roleNoPolicies"
                  : "role",
              {
                role: roleLabel(access.role),
                b: (chunks) => <span className="text-ink font-medium">{chunks}</span>,
              },
            )}
          </p>
          {access.policies.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {access.policies.map((p) => (
                <Badge key={`${p.id}-${p.via}`} appearance="outline" tone="neutral" asChild>
                  <Link href={`/policies/${p.id}`}>{t("via", { name: p.name, via: p.via })}</Link>
                </Badge>
              ))}
            </div>
          )}

          <ul className="grid gap-x-6 gap-y-2 md:grid-cols-2">
            {parsed.plain.map((p) => (
              <li key={p} className="flex items-start gap-2 text-sm">
                <Check className="text-success mt-0.5 size-4 shrink-0" />
                <span>
                  <span className="text-ink">{permissionLabel(p)}</span>
                  {parsed.added.includes(p) && (
                    <span className="text-muted-foreground"> · {t("added")}</span>
                  )}
                  <span className="text-muted-foreground block font-mono text-xs">{p}</span>
                </span>
              </li>
            ))}
            {parsed.removed.map((p) => (
              <li key={`removed-${p}`} className="flex items-start gap-2 text-sm">
                <X className="text-danger mt-0.5 size-4 shrink-0" />
                <span>
                  <span className="text-muted-foreground line-through">{permissionLabel(p)}</span>
                  <span className="text-muted-foreground"> · {t("denied")}</span>
                  <span className="text-muted-foreground block font-mono text-xs">{p}</span>
                </span>
              </li>
            ))}
          </ul>

          {(parsed.grants.length > 0 || parsed.carved.length > 0) && (
            <div>
              <h3 className="text-muted-foreground mb-2 text-xs font-medium uppercase">
                {t("courseSpecific")}
              </h3>
              <ul className="space-y-1.5 text-sm">
                {parsed.grants.map((g) => {
                  const { perm, course } = scoped(g);
                  return (
                    <li key={g} className="flex items-center gap-2">
                      <Check className="text-success size-4 shrink-0" />
                      {t.rich("onlyOn", {
                        permission: permissionLabel(perm),
                        course,
                        b: (chunks) => <span className="text-ink">{chunks}</span>,
                      })}
                    </li>
                  );
                })}
                {parsed.carved.map((g) => {
                  const { perm, course } = scoped(g);
                  return (
                    <li key={g} className="flex items-center gap-2">
                      <X className="text-danger size-4 shrink-0" />
                      {t.rich("except", {
                        permission: permissionLabel(perm),
                        course,
                        b: (chunks) => <span className="text-ink">{chunks}</span>,
                      })}
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </div>
      ) : null}
    </FormSection>
  );
};
