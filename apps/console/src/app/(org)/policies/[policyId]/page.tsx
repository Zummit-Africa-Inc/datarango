"use client";

import { useTranslations } from "next-intl";
import { FileText, Trash2, UserRound, UsersRound } from "lucide-react";
import { useParams, useRouter } from "next/navigation";
import { useMemo, useState } from "react";

import { useActiveOrg, usePermission } from "@datarango/auth";
import {
  Button,
  ConfirmDestructive,
  DataTable,
  DetailTabs,
  PageLayout,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Skeleton,
  createColumns,
} from "@datarango/ui";

import {
  BackButton,
  FormSection,
  Notice,
  Permission,
  useFormatRelative,
  useRoleLabel,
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
  const t = useTranslations("console.policies");
  const canManage = usePermission("org.roles.manage");
  const canView = usePermission("org.members.view");
  const { data: catalog } = useOrgPermissionCatalog();
  const { data: policy, isLoading } = useOrgPolicy(canView ? activeOrgId : null, policyId);
  const remove = useDeletePolicy(activeOrgId ?? "");
  const [confirming, setConfirming] = useState(false);

  return (
    <PageLayout
      title={policy?.name ?? t("one")}
      subtitle={policy?.description ?? t("detailSubtitle")}
      actions={[
        <BackButton key="back" href="/policies" label={t("all")} />,
        ...(canManage && policy
          ? [
              <Button key="delete" variant="destructive" onClick={() => setConfirming(true)}>
                {t("delete")}
              </Button>,
            ]
          : []),
      ]}
    >
      {!activeOrgId || !canView ? (
        <Notice
          title={t("cantSee")}
          body={t.rich("viewNeeds", { p: () => <Permission name="org.members.view" /> })}
        />
      ) : isLoading || !catalog ? (
        <Skeleton skeleton="page" />
      ) : !policy ? (
        <Notice title={t("notFound")} body={t("notFoundHint")} />
      ) : (
        <DetailTabs
          tabs={[
            {
              value: "attached",
              label: t("attachments.title"),
              icon: UsersRound,
              count: policy.attachments.length,
              content: <Attachments orgId={activeOrgId} policy={policy} canManage={canManage} />,
            },
            {
              value: "document",
              label: t("document"),
              icon: FileText,
              content: canManage ? (
                <PolicyEditor
                  key={policy.updatedAt ?? policy.createdAt}
                  orgId={activeOrgId}
                  catalog={catalog.permissions}
                  existing={policy}
                />
              ) : (
                <FormSection title={t("document")} cols={1}>
                  <pre className="bg-muted overflow-x-auto rounded-xs p-4 font-mono text-xs">
                    {JSON.stringify({ statements: policy.statements }, null, 2)}
                  </pre>
                </FormSection>
              ),
            },
          ]}
        />
      )}

      {policy && (
        <ConfirmDestructive
          open={confirming}
          onOpenChange={setConfirming}
          title={t("deleteTitle", { name: policy.name })}
          description={t("deleteBody", { count: policy.attachments.length })}
          pending={remove.isPending}
          onConfirm={() =>
            remove.mutate({ policyId: policy.id }, { onSuccess: () => router.push("/policies") })
          }
        />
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
  const t = useTranslations("console.policies.attachments");
  const roleLabel = useRoleLabel();
  const formatRelative = useFormatRelative();
  const { data: roles } = useOrgRoles(orgId);
  const { data: members } = useOrgMembers(orgId);
  const attach = useAttachPolicy(orgId);
  const detach = useDetachPolicy(orgId);
  const [type, setType] = useState<PolicyTargetType>("role");
  const [target, setTarget] = useState("");
  const [detaching, setDetaching] = useState<(typeof policy.attachments)[number] | null>(null);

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
    return m ? memberLabel(m) : t("former");
  };

  return (
    <FormSection title={t("title")} cols={1} description={t("description")}>
      <DataTable
        columns={createColumns<(typeof policy.attachments)[number]>({
          columns: [
            {
              id: "target",
              header: t("columns.target"),
              cell: ({ row }) => (
                <div className="flex items-center gap-2">
                  {row.original.targetType === "role" ? (
                    <UsersRound className="text-muted-foreground size-4 shrink-0" />
                  ) : (
                    <UserRound className="text-muted-foreground size-4 shrink-0" />
                  )}
                  <span className="text-foreground text-sm">
                    {labelOf(row.original.targetType, row.original.target)}
                  </span>
                </div>
              ),
            },
            {
              id: "attached",
              header: t("columns.attached"),
              cell: ({ row }) => (
                <span className="text-muted-foreground text-xs">
                  {t("attachedWhen", {
                    type: row.original.targetType,
                    when: formatRelative(row.original.createdAt),
                  })}
                </span>
              ),
            },
          ],
          actions: canManage
            ? (a) => [
                {
                  label: t("detach", { name: labelOf(a.targetType, a.target) }),
                  icon: Trash2,
                  variant: "destructive",
                  onClick: () => setDetaching(a),
                },
              ]
            : undefined,
        })}
        data={policy.attachments}
        total={policy.attachments.length}
        pageSize={Math.max(policy.attachments.length, 1)}
        onPageChange={() => undefined}
        showPageSizeChange={false}
        empty={{ title: t("none") }}
      />

      <ConfirmDestructive
        open={!!detaching}
        onOpenChange={(open) => !open && setDetaching(null)}
        title={t("detachTitle", {
          name: detaching ? labelOf(detaching.targetType, detaching.target) : "",
        })}
        description={t("detachBody")}
        confirmLabel={t("detachHold")}
        pending={detach.isPending}
        onConfirm={() =>
          detaching &&
          detach.mutate(
            { policyId: policy.id, attachmentId: detaching.id },
            { onSuccess: () => setDetaching(null) },
          )
        }
      />

      {canManage && (
        <div className="flex flex-wrap items-end gap-2">
          <Select
            value={type}
            onValueChange={(v) => {
              setType(v as PolicyTargetType);
              setTarget("");
            }}
          >
            <SelectTrigger className="w-36" aria-label={t("attachTo")}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="role">{t("aRole")}</SelectItem>
              <SelectItem value="member">{t("aMember")}</SelectItem>
            </SelectContent>
          </Select>
          <Select value={target} onValueChange={setTarget} disabled={options.length === 0}>
            <SelectTrigger className="w-72" aria-label={type === "role" ? t("role") : t("member")}>
              <SelectValue
                placeholder={
                  options.length === 0
                    ? type === "role"
                      ? t("noMoreRoles")
                      : t("noMoreMembers")
                    : type === "role"
                      ? t("chooseRole")
                      : t("chooseMember")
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
            {t("attach")}
          </Button>
        </div>
      )}
    </FormSection>
  );
};
