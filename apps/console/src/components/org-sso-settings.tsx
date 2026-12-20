"use client";

import { useTranslations } from "next-intl";
import { AlertTriangle, Check, CheckCircle2, Copy, Globe, Trash2 } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { Badge, Button, ConfirmDestructive, Input, Label, Switch } from "@datarango/ui";

import {
  useAddOrgDomain,
  useDeleteOrgSso,
  useOrgDomains,
  useOrgSso,
  useRemoveOrgDomain,
  useSetOrgSsoEnabled,
  useUpsertOrgSso,
  useVerifyOrgDomain,
  type OrgDomain,
} from "@/hooks/sso";
import { useRoleLabel } from "@/components/console-ui";

/**
 * Domains and single sign-on, shown on the Security tab of org settings.
 * Domain verification is what SSO rests on: an IdP can assert any email, so
 * the address is matched back to the org only through verified domains.
 */

/** Both sections, loading their own data. */
const ISSUER_EXAMPLE = "https://login.microsoftonline.com/<tenant>/v2.0";

export const DomainsAndSso = ({ orgId, roles }: { orgId: string; roles: string[] }) => {
  const { data: domains } = useOrgDomains(orgId);
  return (
    <>
      <DomainsSection orgId={orgId} domains={domains ?? []} />
      <SsoSection
        orgId={orgId}
        hasVerifiedDomain={(domains ?? []).some((d) => d.verified)}
        roles={roles}
      />
    </>
  );
};

/* --------------------------------- domains -------------------------------- */

export const DomainsSection = ({ orgId, domains }: { orgId: string; domains: OrgDomain[] }) => {
  const t = useTranslations("console.sso.domains");
  const [value, setValue] = useState("");
  const add = useAddOrgDomain(orgId);

  const submit = () => {
    const domain = value.trim().toLowerCase();
    if (!domain) return;
    add.mutate({ domain }, { onSuccess: () => setValue("") });
  };

  return (
    <section className="border-border bg-card rounded-xs border p-5">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h2 className="text-foreground text-sm font-medium">{t("title")}</h2>
          <p className="text-muted-foreground mt-1 max-w-prose text-sm">{t("body")}</p>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-end gap-2">
        <div className="min-w-56 flex-1">
          <Label htmlFor="domain">{t("add")}</Label>
          <Input
            id="domain"
            placeholder={t("placeholder")}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && submit()}
          />
        </div>
        <Button disabled={!value.trim() || add.isPending} onClick={submit}>
          {add.isPending ? t("claiming") : t("claim")}
        </Button>
      </div>

      {domains.length === 0 ? (
        <p className="text-muted-foreground mt-4 text-sm">{t("none")}</p>
      ) : (
        <ul className="mt-4 space-y-3">
          {domains.map((domain) => (
            <DomainRow key={domain.id} orgId={orgId} domain={domain} />
          ))}
        </ul>
      )}
    </section>
  );
};

const DomainRow = ({ orgId, domain }: { orgId: string; domain: OrgDomain }) => {
  const t = useTranslations("console.sso.domains");
  const verify = useVerifyOrgDomain(orgId);
  const remove = useRemoveOrgDomain(orgId);

  // Inline rather than a toast: the confirmation belongs next to the value you
  // just copied, and a DNS record is something you paste immediately.
  const [copied, setCopied] = useState<"host" | "value" | null>(null);

  const copy = async (text: string, which: "host" | "value") => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(which);
      setTimeout(() => setCopied((c) => (c === which ? null : c)), 1500);
    } catch {
      // Clipboard access can be refused (insecure origin, permissions). The
      // value stays selectable on screen, so this is not worth an error toast.
    }
  };

  return (
    <li className="border-border rounded-xs border p-3">
      <div className="flex flex-wrap items-center gap-3">
        <Globe className="text-muted-foreground size-4 shrink-0" />
        <span className="mono-data text-foreground min-w-0 flex-1 truncate text-sm">
          {domain.domain}
        </span>
        {domain.verified ? (
          <Badge variant="success">
            <CheckCircle2 className="size-3" />
            {t("verified")}
          </Badge>
        ) : (
          <Badge variant="outline">{t("pending")}</Badge>
        )}
        {!domain.verified && (
          <Button
            size="sm"
            variant="outline"
            disabled={verify.isPending}
            onClick={() => verify.mutate({ domainId: domain.id })}
          >
            {verify.isPending ? t("checking") : t("check")}
          </Button>
        )}
        <ConfirmDestructive
          trigger={
            <Button
              size="sm"
              variant="ghost"
              disabled={remove.isPending}
              aria-label={t("remove", { domain: domain.domain })}
            >
              <Trash2 className="size-3.5" />
            </Button>
          }
          title={t("removeTitle", { domain: domain.domain })}
          description={t("removeBody")}
          confirmLabel={t("removeHold")}
          pending={remove.isPending}
          onConfirm={() => remove.mutate({ domainId: domain.id })}
        />
      </div>

      {/* Shown after verification too, not just before: when SSO stops working
          this is the first thing to check, and hiding it would mean an admin
          has to guess what record we look for. */}
      <div className="bg-muted/40 mt-3 space-y-2 rounded-xs p-3 text-xs">
        <p className="text-muted-foreground">{t("publish")}</p>
        <div className="flex items-center gap-2">
          <span className="text-muted-foreground w-12 shrink-0">{t("host")}</span>
          <span className="mono-data text-foreground min-w-0 flex-1 truncate">
            {domain.txtHost}
          </span>
          <Button
            size="sm"
            variant="ghost"
            aria-label={t("copyHost")}
            onClick={() => copy(domain.txtHost, "host")}
          >
            {copied === "host" ? <Check className="size-3" /> : <Copy className="size-3" />}
          </Button>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-muted-foreground w-12 shrink-0">{t("value")}</span>
          <span className="mono-data text-foreground min-w-0 flex-1 truncate">
            {domain.txtRecord}
          </span>
          <Button
            size="sm"
            variant="ghost"
            aria-label={t("copyValue")}
            onClick={() => copy(domain.txtRecord, "value")}
          >
            {copied === "value" ? <Check className="size-3" /> : <Copy className="size-3" />}
          </Button>
        </div>
      </div>

      {verify.error && (
        <p className="text-danger mt-2 text-xs">
          {t("notVisible", { error: verify.error.message })}
        </p>
      )}
    </li>
  );
};

/* ----------------------------------- sso ---------------------------------- */

export const SsoSection = ({
  orgId,
  hasVerifiedDomain,
  roles,
}: {
  orgId: string;
  hasVerifiedDomain: boolean;
  roles: string[];
}) => {
  const t = useTranslations("console.sso.connection");
  const tc = useTranslations("console.common");
  const roleLabel = useRoleLabel();
  const { data: sso } = useOrgSso(orgId);
  const upsert = useUpsertOrgSso(orgId);
  const setEnabled = useSetOrgSsoEnabled(orgId);
  const remove = useDeleteOrgSso(orgId);
  const [confirming, setConfirming] = useState<"disable" | "remove" | null>(null);

  const [authority, setAuthority] = useState("");
  const [clientId, setClientId] = useState("");
  const [clientSecret, setClientSecret] = useState("");
  const [defaultRole, setDefaultRole] = useState("member");

  // Seed the form from the server once it arrives, and re-seed if it changes
  // underneath (another admin saving). The secret is never seeded — no route
  // returns one — which is exactly why blank has to mean "keep".
  useEffect(() => {
    if (!sso) return;
    setAuthority(sso.authority);
    setClientId(sso.clientId);
    setDefaultRole(sso.defaultRole);
  }, [sso]);

  const roleOptions = useMemo(
    () => (roles.length > 0 ? roles : ["member", "admin", "owner"]),
    [roles],
  );

  const isCreate = !sso;
  const secretRequired = isCreate || !sso?.hasSecret;
  const canSave =
    authority.trim().length > 0 &&
    clientId.trim().length > 0 &&
    (!secretRequired || clientSecret.trim().length > 0);

  const save = () => {
    upsert.mutate(
      {
        authority: authority.trim(),
        clientId: clientId.trim(),
        // Blank is omitted rather than sent: the server reads absent/empty as
        // "keep the stored secret", and sending "" on an update would be the
        // same thing said less clearly.
        clientSecret: clientSecret.trim() || undefined,
        defaultRole,
      },
      { onSuccess: () => setClientSecret("") },
    );
  };

  return (
    <section className="border-border bg-card rounded-xs border p-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h2 className="text-foreground text-sm font-medium">{t("title")}</h2>
          <p className="text-muted-foreground mt-1 max-w-prose text-sm">{t("body")}</p>
        </div>
        {sso && (
          <div className="flex shrink-0 items-center gap-2">
            <Label htmlFor="sso-enabled" className="text-sm">
              {sso.enabled ? t("enabled") : t("disabled")}
            </Label>
            <Switch
              id="sso-enabled"
              checked={sso.enabled}
              disabled={setEnabled.isPending}
              // Turning it on is immediate; turning it off is held to confirm.
              onCheckedChange={(enabled) =>
                enabled ? setEnabled.mutate({ enabled }) : setConfirming("disable")
              }
            />
          </div>
        )}
      </div>

      {!hasVerifiedDomain && (
        <div className="border-border bg-muted/40 mt-4 flex gap-3 rounded-xs border p-3">
          <AlertTriangle className="text-muted-foreground mt-0.5 size-4 shrink-0" />
          <p className="text-muted-foreground text-sm">{t("noDomain")}</p>
        </div>
      )}

      <div className="mt-4 grid gap-4 md:grid-cols-2">
        <div>
          <Label htmlFor="authority">{t("issuer")}</Label>
          <Input
            id="authority"
            placeholder={ISSUER_EXAMPLE}
            value={authority}
            onChange={(e) => setAuthority(e.target.value)}
          />
          <p className="text-muted-foreground mt-1 text-xs">{t("issuerHint")}</p>
        </div>
        <div>
          <Label htmlFor="clientId">{t("clientId")}</Label>
          <Input
            id="clientId"
            value={clientId}
            onChange={(e) => setClientId(e.target.value)}
            placeholder={t("clientIdPlaceholder")}
          />
        </div>
        <div>
          <Label htmlFor="clientSecret">{t("secret")}</Label>
          <Input
            id="clientSecret"
            type="password"
            autoComplete="off"
            value={clientSecret}
            onChange={(e) => setClientSecret(e.target.value)}
            placeholder={secretRequired ? t("required") : t("keepSecret")}
          />
          <p className="text-muted-foreground mt-1 text-xs">
            {secretRequired ? t("secretNew") : t("secretStored")}
          </p>
        </div>
        <div>
          <Label htmlFor="defaultRole">{t("defaultRole")}</Label>
          <select
            id="defaultRole"
            className="border-border bg-card focus-visible:ring-ring h-9 w-full rounded-xs border px-3 text-sm focus-visible:ring-1 focus-visible:outline-none"
            value={defaultRole}
            onChange={(e) => setDefaultRole(e.target.value)}
          >
            {roleOptions.map((role) => (
              <option key={role} value={role}>
                {roleLabel(role)}
              </option>
            ))}
          </select>
          <p className="text-muted-foreground mt-1 text-xs">{t("defaultRoleHint")}</p>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <Button disabled={!canSave || upsert.isPending} onClick={save}>
          {upsert.isPending ? tc("saving") : isCreate ? t("save") : t("saveChanges")}
        </Button>
        {sso && (
          <Button
            variant="ghost"
            disabled={remove.isPending}
            onClick={() => setConfirming("remove")}
            className="text-danger"
          >
            <Trash2 className="size-3.5" />
            {t("remove")}
          </Button>
        )}
      </div>

      <ConfirmDestructive
        open={confirming === "disable"}
        onOpenChange={(open) => !open && setConfirming(null)}
        title={t("disableTitle")}
        description={t("disableBody")}
        confirmLabel={t("disableHold")}
        pending={setEnabled.isPending}
        onConfirm={() =>
          setEnabled.mutate({ enabled: false }, { onSuccess: () => setConfirming(null) })
        }
      />
      <ConfirmDestructive
        open={confirming === "remove"}
        onOpenChange={(open) => !open && setConfirming(null)}
        title={t("removeTitle")}
        description={t("removeBody")}
        mode="type"
        confirmLabel={t("remove")}
        pending={remove.isPending}
        onConfirm={() => remove.mutate(undefined, { onSuccess: () => setConfirming(null) })}
      />
    </section>
  );
};
