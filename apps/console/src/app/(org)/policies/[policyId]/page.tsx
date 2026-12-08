"use client";

import { Trash2, UserRound, UsersRound } from "lucide-react";
import { useParams, useRouter } from "next/navigation";
import { useMemo, useState } from "react";

import { useActiveOrg, usePermission } from "@datarango/auth";
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  PageLayout,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Skeleton,
} from "@datarango/ui";

import {
  BackButton,
  FormSection,
  Notice,
  Permission,
  formatRelative,
  roleLabel,
} from "@/components/console-ui";
import { PolicyEditor } from "@/components/policy-editor";
import { memberLabel, useOrgMembers, useOrgPermissionCatalog, useOrgRoles } from "@/hooks/orgs";
import {
  useAttachPolicy,
  useDeletePolicy,
  useDetachPolicy,
  useOrgPolicy,
  type OrgPolicy,
  type PolicyTargetType,
} from "@/hooks/policies";

export default function PolicyPage() {
  const { policyId } = useParams<{ policyId: string }>();
  const router = useRouter();
  const { activeOrgId } = useActiveOrg();
  const canManage = usePermission("org.roles.manage");
  const canView = usePermission("org.members.view");
  const { data: catalog } = useOrgPermissionCatalog();
  const { data: policy, isLoading } = useOrgPolicy(canView ? activeOrgId : null, policyId);
  const remove = useDeletePolicy(activeOrgId ?? "");
  const [confirming, setConfirming] = useState(false);

  return (
    <PageLayout
      title={policy?.name ?? "Access policy"}
      subtitle={policy?.description ?? "Statements, and who the policy applies to."}
      actions={[
        <BackButton key="back" href="/policies" label="All policies" />,
        ...(canManage && policy
          ? [
              <Button key="delete" variant="destructive" onClick={() => setConfirming(true)}>
                Delete
              </Button>,
            ]
          : []),
      ]}
    >
      {!activeOrgId || !canView ? (
        <Notice
          title="You can't see access policies"
          body={
            <>
              Viewing them needs <Permission name="org.members.view" />.
            </>
          }
        />
      ) : isLoading || !catalog ? (
        <Skeleton skeleton="page" />
      ) : !policy ? (
        <Notice title="Policy not found" body="It may have been deleted." />
      ) : (
        <div className="space-y-6">
          <Attachments orgId={activeOrgId} policy={policy} canManage={canManage} />
          {canManage ? (
            <PolicyEditor
              key={policy.updatedAt ?? policy.createdAt}
              orgId={activeOrgId}
              catalog={catalog.permissions}
              existing={policy}
            />
          ) : (
            <FormSection title="Document" cols={1}>
              <pre className="bg-muted overflow-x-auto rounded-xs p-4 font-mono text-xs">
                {JSON.stringify({ statements: policy.statements }, null, 2)}
              </pre>
            </FormSection>
          )}
        </div>
      )}

      {policy && confirming && (
        <Dialog open onOpenChange={(open) => !open && setConfirming(false)}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Delete {policy.name}?</DialogTitle>
              <DialogDescription>
                {policy.attachments.length > 0
                  ? `It's attached to ${policy.attachments.length} role${policy.attachments.length === 1 ? "" : "s"} or member${policy.attachments.length === 1 ? "" : "s"}. Their access goes back to what their roles and other policies give them.`
                  : "It isn't attached to anyone, so nobody's access changes."}{" "}
                This can't be undone.
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button variant="ghost" onClick={() => setConfirming(false)}>
                Cancel
              </Button>
              <Button
                variant="destructive"
                disabled={remove.isPending}
                onClick={() =>
                  remove.mutate(
                    { policyId: policy.id },
                    { onSuccess: () => router.push("/policies") },
                  )
                }
              >
                Delete policy
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </PageLayout>
  );
}

/** Who the policy applies to: roles (everyone holding them) and individual members. */
const Attachments = ({
  orgId,
  policy,
  canManage,
}: {
  orgId: string;
  policy: OrgPolicy;
  canManage: boolean;
}) => {
  const { data: roles } = useOrgRoles(orgId);
  const { data: members } = useOrgMembers(orgId);
  const attach = useAttachPolicy(orgId);
  const detach = useDetachPolicy(orgId);
  const [type, setType] = useState<PolicyTargetType>("role");
  const [target, setTarget] = useState("");

  const byUser = useMemo(() => new Map((members ?? []).map((m) => [m.userId, m])), [members]);
  const attached = new Set(policy.attachments.map((a) => `${a.targetType}:${a.target}`));

  // Owners are exempt, so neither the owner role nor owners are offered.
  const roleOptions = (roles ?? [])
    .filter((r) => r.name !== "owner" && !attached.has(`role:${r.name}`))
    .map((r) => ({ value: r.name, label: roleLabel(r.name) }));
  const memberOptions = (members ?? [])
    .filter((m) => m.active && m.role !== "owner" && !attached.has(`member:${m.userId}`))
    .map((m) => ({ value: m.userId, label: `${memberLabel(m)} · ${roleLabel(m.role)}` }));
  const options = type === "role" ? roleOptions : memberOptions;

  const labelOf = (targetType: PolicyTargetType, value: string) => {
    if (targetType === "role") return roleLabel(value);
    const m = byUser.get(value);
    return m ? memberLabel(m) : "Former member";
  };

  return (
    <FormSection
      title="Attached to"
      cols={1}
      description="Attach to a role to apply it to everyone who holds that role, or to one member. Changes reach signed-in members within about 30 seconds."
    >
      {policy.attachments.length === 0 ? (
        <p className="text-muted-foreground text-sm">
          Not attached yet, so it doesn&apos;t affect anyone.
        </p>
      ) : (
        <ul className="divide-hairline divide-y">
          {policy.attachments.map((a) => (
            <li key={a.id} className="flex items-center gap-3 py-2.5">
              {a.targetType === "role" ? (
                <UsersRound className="text-muted-foreground size-4 shrink-0" />
              ) : (
                <UserRound className="text-muted-foreground size-4 shrink-0" />
              )}
              <div className="min-w-0">
                <p className="text-ink text-sm">{labelOf(a.targetType, a.target)}</p>
                <p className="text-muted-foreground text-xs">
                  {a.targetType === "role" ? "Role" : "Member"} · attached{" "}
                  {formatRelative(a.createdAt)}
                </p>
              </div>
              {canManage && (
                <Button
                  size="sm"
                  variant="ghost"
                  className="ml-auto"
                  disabled={detach.isPending}
                  aria-label={`Detach from ${labelOf(a.targetType, a.target)}`}
                  onClick={() => detach.mutate({ policyId: policy.id, attachmentId: a.id })}
                >
                  <Trash2 className="size-4" />
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}

      {canManage && (
        <div className="flex flex-wrap items-end gap-2">
          <Select
            value={type}
            onValueChange={(v) => {
              setType(v as PolicyTargetType);
              setTarget("");
            }}
          >
            <SelectTrigger className="w-36" aria-label="Attach to">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="role">A role</SelectItem>
              <SelectItem value="member">A member</SelectItem>
            </SelectContent>
          </Select>
          <Select value={target} onValueChange={setTarget} disabled={options.length === 0}>
            <SelectTrigger className="w-72" aria-label={type === "role" ? "Role" : "Member"}>
              <SelectValue
                placeholder={
                  options.length === 0
                    ? type === "role"
                      ? "No more roles to attach"
                      : "No more members to attach"
                    : type === "role"
                      ? "Choose a role"
                      : "Choose a member"
                }
              />
            </SelectTrigger>
            <SelectContent>
              {options.map((o) => (
                <SelectItem key={o.value} value={o.value}>
                  {o.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button
            disabled={!target || attach.isPending}
            onClick={() =>
              attach.mutate(
                { policyId: policy.id, targetType: type, target },
                { onSuccess: () => setTarget("") },
              )
            }
          >
            Attach
          </Button>
        </div>
      )}
    </FormSection>
  );
};
