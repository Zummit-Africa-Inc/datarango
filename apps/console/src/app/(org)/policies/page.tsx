"use client";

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
  formatRelative,
  matches,
  roleLabel,
} from "@/components/console-ui";
import { useCourseTitles } from "@/hooks/course-titles";
import { memberLabel, permissionLabel, useOrgMembers } from "@/hooks/orgs";
import {
  COURSE_PREFIX,
  describeStatement,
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
  const canManage = usePermission("org.roles.manage");
  const canView = usePermission("org.members.view");
  const { data: policies, isLoading } = useOrgPolicies(canView ? activeOrgId : null);
  const titles = useCourseTitles(activeOrgId);
  const [search, setSearch] = useState("");
  const [effect, setEffect] = useState<string[]>([]);

  if (!activeOrgId || !canView) {
    return (
      <PageLayout title="Access Policies">
        <Notice
          title="You can't see access policies"
          body={
            <>
              Viewing them needs <Permission name="org.members.view" />.
            </>
          }
        />
      </PageLayout>
    );
  }

  const courseTitle = (id: string) => titles.get(id) ?? "a course";
  const rows = (policies ?? []).filter(
    (p) =>
      matches(search, p.name, p.description) &&
      (effect.length === 0 || p.statements.some((s) => effect.includes(s.effect))),
  );

  return (
    <PageLayout
      title="Access policies"
      subtitle="Fine-tune what roles and members can do. Policies add or remove permissions on top of a role, across the organization or on specific courses. A deny always wins, and owners are never affected."
      actions={
        canManage
          ? [
              <Button key="new" asChild>
                <Link href="/policies/new">New policy</Link>
              </Button>,
            ]
          : []
      }
    >
      {!canManage && (
        <p className="text-muted-foreground text-sm">
          You can look but not change policies. Editing needs <Permission name="org.roles.manage" />
          .
        </p>
      )}

      <ListToolbar
        search={{ value: search, onChange: setSearch, placeholder: "Search policies…" }}
        filters={[
          {
            key: "effect",
            label: "Contains",
            options: [
              { value: "allow", label: "Allow statements" },
              { value: "deny", label: "Deny statements" },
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
          title="No policies yet"
          body={
            canManage ? (
              <>
                Members get exactly their role&apos;s permissions until you add a policy.{" "}
                <Link href="/policies/new" className="text-ink underline underline-offset-2">
                  Create one
                </Link>{" "}
                to, for example, let someone manage just a few courses.
              </>
            ) : (
              "Members get exactly their role's permissions."
            )
          }
        />
      ) : rows.length === 0 ? (
        <Notice title="No policies match" body="Try a different search or clear the filter." />
      ) : (
        <div className="border-hairline bg-card overflow-x-auto rounded-xs border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="min-w-56">Policy</TableHead>
                <TableHead className="min-w-64">Statements</TableHead>
                <TableHead>Attached to</TableHead>
                <TableHead>Updated</TableHead>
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
                    {attachedSummary(p)}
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

const attachedSummary = (p: OrgPolicy) => {
  const roles = p.attachments.filter((a) => a.targetType === "role").length;
  const members = p.attachments.length - roles;
  if (roles + members === 0) return "Not attached";
  return [
    roles && `${roles} role${roles === 1 ? "" : "s"}`,
    members && `${members} member${members === 1 ? "" : "s"}`,
  ]
    .filter(Boolean)
    .join(" · ");
};

const StatementSummary = ({
  policy,
  courseTitle,
}: {
  policy: OrgPolicy;
  courseTitle: (id: string) => string;
}) => {
  const [first, ...rest] = policy.statements;
  if (!first) return null;
  return (
    <span className="flex flex-wrap items-center gap-1.5">
      <Badge tone={first.effect === "deny" ? "danger" : "success"} appearance="soft">
        {first.effect === "deny" ? "Deny" : "Allow"}
      </Badge>
      <span className="text-ink">
        {describeStatement(first, courseTitle).replace(/^(Allow|Deny) /, "")}
      </span>
      {rest.length > 0 && <span className="text-muted-foreground">+{rest.length} more</span>}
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
    <FormSection
      title="Check a member's access"
      cols={1}
      description="What someone can do right now: their role's permissions, changed by any policies on them or their role."
    >
      <div className="max-w-sm">
        <Select value={userId} onValueChange={setUserId}>
          <SelectTrigger className="w-full" aria-label="Member">
            <SelectValue placeholder="Choose a member" />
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
            Role <span className="text-ink font-medium">{roleLabel(access.role)}</span>
            {access.ownerExempt
              ? ". Owners always have every permission; policies don't apply to them."
              : access.policies.length === 0
                ? ". No policies apply, so they have exactly the role's permissions."
                : "."}
          </p>
          {access.policies.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {access.policies.map((p) => (
                <Badge key={`${p.id}-${p.via}`} appearance="outline" tone="neutral" asChild>
                  <Link href={`/policies/${p.id}`}>
                    {p.name} · via {p.via === "role" ? "role" : "member"}
                  </Link>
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
                    <span className="text-muted-foreground"> · added by policy</span>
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
                  <span className="text-muted-foreground"> · denied by policy</span>
                  <span className="text-muted-foreground block font-mono text-xs">{p}</span>
                </span>
              </li>
            ))}
          </ul>

          {(parsed.grants.length > 0 || parsed.carved.length > 0) && (
            <div>
              <h3 className="text-muted-foreground mb-2 text-xs font-medium uppercase">
                Course-specific
              </h3>
              <ul className="space-y-1.5 text-sm">
                {parsed.grants.map((g) => {
                  const { perm, course } = scoped(g);
                  return (
                    <li key={g} className="flex items-center gap-2">
                      <Check className="text-success size-4 shrink-0" />
                      {permissionLabel(perm)} on <span className="text-ink">{course}</span> only
                    </li>
                  );
                })}
                {parsed.carved.map((g) => {
                  const { perm, course } = scoped(g);
                  return (
                    <li key={g} className="flex items-center gap-2">
                      <X className="text-danger size-4 shrink-0" />
                      {permissionLabel(perm)} everywhere except{" "}
                      <span className="text-ink">{course}</span>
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
