"use client";

import { useFormatter, useTranslations } from "next-intl";
import {
  AlertTriangle,
  CheckCircle2,
  KeyRound,
  Power,
  ShieldCheck,
  Sparkles,
  Trash2,
} from "lucide-react";
import { useState } from "react";

import { useActiveOrg, usePermission } from "@datarango/auth";
import {
  Badge,
  Button,
  ConfirmDestructive,
  Input,
  Label,
  PageLayout,
  Skeleton,
  Switch,
} from "@datarango/ui";

import { useFormatDate } from "@/components/console-ui";
import {
  AI_PROVIDERS,
  providerLabel,
  useAiCredentials,
  useAiPricing,
  useAiSettings,
  useAiUsage,
  useDeleteAiCredential,
  usePutAiCredential,
  useSetAiEnabled,
  useSetAiMetering,
  useSetPreferredAiProvider,
  type AiCredential,
  type AiFundingSource,
  type AiPrice,
  type AiProvider,
  type AiUsage,
} from "@/hooks/ai";

/**
 * AI settings for the org: how its AI is paid for, its own provider keys, and
 * how much it has used.
 *
 * Who pays is decided per call by the ai service, in this order: the org's
 * own key (BYOK, their bill) → metered platform keys if the org opted in
 * (billed per token on the seat invoice) → a limited platform allowance.
 * This page is where an org moves between those.
 *
 * Three permissions, checked again on the server: `org.settings.manage` for
 * keys and the preferred provider, `org.billing.manage` for the metered
 * opt-in, `org.billing.view` for usage. Sections the viewer can't use are
 * hidden rather than left to 403.
 */
export default function AiSettingsPage() {
  const { activeOrgId } = useActiveOrg();
  const t = useTranslations("console.ai");
  const canManageSettings = usePermission("org.settings.manage");
  const canViewBilling = usePermission("org.billing.view");
  const canManageBilling = usePermission("org.billing.manage");

  const inOrg = !!activeOrgId;
  const canSeeSettings = inOrg && (canManageSettings || canViewBilling);

  const { data: settingsData, isLoading: settingsLoading } = useAiSettings(canSeeSettings);
  const { data: credentialData, isLoading: credentialsLoading } = useAiCredentials(
    inOrg && canManageSettings,
  );
  const { data: usageData } = useAiUsage(inOrg && canViewBilling);
  const { data: pricing } = useAiPricing(canSeeSettings);

  if (!activeOrgId) {
    return (
      <PageLayout title={t("title")} subtitle={t("pickOrg")}>
        <p className="text-muted-foreground text-sm">{t("personal")}</p>
      </PageLayout>
    );
  }

  if (!canSeeSettings) {
    return (
      <PageLayout title={t("title")} subtitle={t("subtitleShort")}>
        <div className="border-border bg-card rounded-xs border px-6 py-12 text-center">
          <ShieldCheck className="text-muted-foreground mx-auto size-8" strokeWidth={1.5} />
          <p className="text-foreground font-display mt-3 text-lg">{t("cantSee")}</p>
          <p className="text-muted-foreground mx-auto mt-1 max-w-prose text-sm">
            {t.rich("cantSeeBody", {
              settings: () => (
                <span className="mono-data text-foreground">org.settings.manage</span>
              ),
              billing: () => <span className="mono-data text-foreground">org.billing.view</span>,
            })}
          </p>
        </div>
      </PageLayout>
    );
  }

  const settings = settingsData?.settings;
  const credentials = credentialData?.credentials ?? [];
  const usage = usageData?.usage;

  return (
    <PageLayout
      title={t("title")}
      subtitle={t("subtitle")}
      actions={[usage ? <FundingBadge key="funding" source={usage.fundingSource} /> : null].filter(
        Boolean,
      )}
    >
      {settingsLoading || (canManageSettings && credentialsLoading) ? (
        <Skeleton skeleton="page" />
      ) : (
        <div className="space-y-6">
          {settings?.hasMinors && (
            <MinorsNotice hasKey={credentials.length > 0} dpaSigned={settings.dpaSigned} />
          )}
          {settings && (
            <OptInSection
              enabled={settings.aiEnabled}
              canManage={canManageSettings}
              included={usage?.fundingSource === "platform_limited" ? usage : undefined}
            />
          )}
          {settings?.aiEnabled && usage && <UsageSection usage={usage} />}
          {settings && (
            <MeteringSection
              optIn={settings.meteredOptIn}
              aiEnabled={settings.aiEnabled}
              hasKey={credentials.length > 0}
              canManage={canManageBilling}
              prices={pricing?.rates ?? []}
              marginPercent={pricing?.marginPercent ?? 0}
            />
          )}
          {canManageSettings && (
            <>
              <KeysSection credentials={credentials} />
              {settings && (
                <PreferredSection
                  preferred={settings.preferredProvider}
                  credentials={credentials}
                />
              )}
            </>
          )}
        </div>
      )}
    </PageLayout>
  );
}

/* --------------------------------- minors --------------------------------- */

/** Learners under 18: AI runs only on the org's own key, with a signed DPA on record. */
const MinorsNotice = ({ hasKey, dpaSigned }: { hasKey: boolean; dpaSigned: boolean }) => {
  const t = useTranslations("console.ai.minors");
  return (
    <section className="border-border bg-card rounded-xs border p-5" role="status">
      <h2 className="font-display text-foreground text-lg">{t("title")}</h2>
      <p className="text-muted-foreground mt-1 max-w-prose text-sm">{t("body")}</p>
      <ul className="text-foreground mt-3 space-y-1 text-sm">
        {!hasKey && <li>{t("needsKey")}</li>}
        <li>{dpaSigned ? t("dpaOnRecord") : t("needsDpa")}</li>
      </ul>
    </section>
  );
};

/* --------------------------------- funding -------------------------------- */

/** An Azure endpoint is a URL pattern, so its example is the same in every language. */
const AZURE_ENDPOINT_EXAMPLE = "https://<resource>.openai.azure.com";

const FUNDING_SOURCES: AiFundingSource[] = [
  "byok",
  "platform_metered",
  "platform_limited",
  "platform_free",
];
/** A funding source's name and what it means, or null for one this build doesn't know. */
const useFunding = () => {
  const t = useTranslations("console.ai.funding");
  return (source: AiFundingSource) =>
    FUNDING_SOURCES.includes(source)
      ? { label: t(`${source}.label`), detail: t(`${source}.detail`) }
      : null;
};
const FundingBadge = ({ source }: { source: AiFundingSource }) => {
  const funding = useFunding();
  return (
    <Badge variant={source === "platform_limited" ? "outline" : "success"}>
      {funding(source)?.label ?? source}
    </Badge>
  );
};

/* ---------------------------------- usage --------------------------------- */

const UsageSection = ({ usage }: { usage: AiUsage }) => {
  const t = useTranslations("console.ai.usage");
  const funding = useFunding()(usage.fundingSource);

  return (
    <section className="border-border bg-card rounded-xs border p-4">
      <h2 className="font-display text-foreground text-lg">{t("title")}</h2>
      <p className="text-muted-foreground mt-1 max-w-prose text-sm">
        <span className="text-foreground font-medium">
          {funding?.label ?? usage.fundingSource}.
        </span>{" "}
        {funding?.detail}
      </p>

      <div className="mt-4 grid gap-4 md:grid-cols-2">
        <Meter label={t("today")} used={usage.tokensUsed} limit={usage.dailyLimit} />
        <Meter label={t("month")} used={usage.tokensUsedThisMonth} limit={usage.monthlyLimit} />
      </div>
    </section>
  );
};

/**
 * Tokens against a limit. No limit (your own key) shows the count alone —
 * a bar against nothing would suggest a ceiling that doesn't exist.
 */
const Meter = ({ label, used, limit }: { label: string; used: number; limit: number | null }) => {
  const t = useTranslations("console.ai.usage");
  const format = useFormatter();
  const tokens = (n: number) => format.number(n, { notation: "compact", maximumFractionDigits: 1 });
  const share = limit ? Math.min(1, used / limit) : 0;
  const near = limit !== null && share >= 0.8;

  return (
    <div>
      <div className="flex items-baseline justify-between gap-2 text-sm">
        <span className="text-muted-foreground">{label}</span>
        <span className="mono-data text-foreground">
          {tokens(used)}
          <span className="text-muted-foreground">
            {" "}
            {limit !== null ? t("ofLimit", { limit: tokens(limit) }) : t("noLimit")}
          </span>
        </span>
      </div>
      {limit !== null && (
        <div
          className="bg-muted mt-2 h-1.5 overflow-hidden rounded-full"
          role="meter"
          aria-label={t("meter", { label })}
          aria-valuemin={0}
          aria-valuemax={limit}
          aria-valuenow={used}
        >
          <div
            className={`h-full rounded-full ${near ? "bg-warning-solid" : "bg-primary"}`}
            style={{ width: `${share * 100}%` }}
          />
        </div>
      )}
      {near && (
        <p className="text-muted-foreground mt-1 text-xs">
          {share >= 1 ? t("reached") : t("near")}
        </p>
      )}
    </div>
  );
};

/* -------------------------------- metering -------------------------------- */

/**
 * AI is opt-in. Before the switch, the org sees the three ways AI is paid for,
 * so turning it on is an informed choice: what is included, what is billed,
 * and what their own key changes.
 */
const OptInSection = ({
  enabled,
  canManage,
  included,
}: {
  enabled: boolean;
  canManage: boolean;
  included?: AiUsage;
}) => {
  const t = useTranslations("console.ai.optIn");
  const format = useFormatter();
  const setEnabled = useSetAiEnabled();
  const n = (v: number | null | undefined) => (v == null ? "—" : format.number(v));

  return (
    <section className="border-border bg-card rounded-xs border p-4">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h2 className="font-display text-foreground flex items-center gap-2 text-lg">
            <Power className="size-4" />
            {t("title")}
          </h2>
          <p className="text-muted-foreground mt-1 max-w-prose text-sm">
            {enabled ? t("bodyOn") : t("bodyOff")}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <Label htmlFor="ai-enabled" className="text-sm">
            {enabled ? t("on") : t("off")}
          </Label>
          <Switch
            id="ai-enabled"
            checked={enabled}
            disabled={!canManage || setEnabled.isPending}
            onCheckedChange={(next) => setEnabled.mutate({ enabled: next })}
          />
        </div>
      </div>
      <h3 className="text-foreground mt-4 text-sm font-medium">{t("howTitle")}</h3>
      <ol className="text-muted-foreground mt-2 max-w-prose list-decimal space-y-2 ps-5 text-sm">
        <li>
          {included
            ? t("included", { daily: n(included.dailyLimit), monthly: n(included.monthlyLimit) })
            : t("includedGeneric")}
        </li>
        <li>{t("metered")}</li>
        <li>{t("byok")}</li>
      </ol>
      <p className="text-muted-foreground mt-3 max-w-prose text-xs">{t("tokens")}</p>
      {!canManage && (
        <p className="text-muted-foreground mt-3 text-xs">
          {t.rich("needs", { p: () => <span className="mono-data">org.settings.manage</span> })}
        </p>
      )}
    </section>
  );
};

/** Per-million-token prices, margin included, in the currency's major unit. */
const PriceTable = ({ prices, marginPercent }: { prices: AiPrice[]; marginPercent: number }) => {
  const t = useTranslations("console.ai.metering");
  const format = useFormatter();
  const money = (minor: number, currency: string) =>
    format.number(minor / 100, { style: "currency", currency, maximumFractionDigits: 2 });

  if (prices.length === 0) {
    return <p className="text-muted-foreground mt-3 text-sm">{t("noPrices")}</p>;
  }
  return (
    <div className="mt-3 overflow-x-auto">
      <table className="w-full max-w-xl text-sm">
        <thead>
          <tr className="text-muted-foreground border-border border-b text-start text-xs">
            <th className="py-1.5 text-start font-normal">{t("model")}</th>
            <th className="py-1.5 text-end font-normal">{t("input")}</th>
            <th className="py-1.5 text-end font-normal">{t("output")}</th>
          </tr>
        </thead>
        <tbody>
          {prices.map((p) => (
            <tr key={`${p.currency}-${p.model}`} className="border-border border-b last:border-0">
              <td className="mono-data text-foreground py-1.5">
                {p.model === "default" ? t("otherModels") : p.model}
              </td>
              <td className="text-foreground py-1.5 text-end tabular-nums">
                {money(p.inputPerMillionMinor, p.currency)}
              </td>
              <td className="text-foreground py-1.5 text-end tabular-nums">
                {money(p.outputPerMillionMinor, p.currency)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="text-muted-foreground mt-2 text-xs">
        {t("priceNote", { margin: format.number(marginPercent) })}
      </p>
    </div>
  );
};

const MeteringSection = ({
  optIn,
  aiEnabled,
  hasKey,
  canManage,
  prices,
  marginPercent,
}: {
  optIn: boolean;
  aiEnabled: boolean;
  hasKey: boolean;
  canManage: boolean;
  prices: AiPrice[];
  marginPercent: number;
}) => {
  const t = useTranslations("console.ai.metering");
  const setMetering = useSetAiMetering();

  return (
    <section className="border-border bg-card rounded-xs border p-4">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h2 className="font-display text-foreground flex items-center gap-2 text-lg">
            <Sparkles className="size-4" />
            {t("title")}
          </h2>
          <p className="text-muted-foreground mt-1 max-w-prose text-sm">{t("body")}</p>
          {hasKey && (
            <p className="text-muted-foreground mt-2 max-w-prose text-sm">{t("keyFirst")}</p>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <Label htmlFor="metered" className="text-sm">
            {optIn ? t("on") : t("off")}
          </Label>
          <Switch
            id="metered"
            checked={optIn}
            disabled={!canManage || !aiEnabled || setMetering.isPending}
            onCheckedChange={(next) => setMetering.mutate({ optIn: next })}
          />
        </div>
      </div>
      <PriceTable prices={prices} marginPercent={marginPercent} />
      {!aiEnabled && <p className="text-muted-foreground mt-3 text-xs">{t("aiOffFirst")}</p>}
      {!canManage && (
        <p className="text-muted-foreground mt-3 text-xs">
          {t.rich("needs", { p: () => <span className="mono-data">org.billing.manage</span> })}
        </p>
      )}
    </section>
  );
};

/* ---------------------------------- keys ---------------------------------- */

const KeysSection = ({ credentials }: { credentials: AiCredential[] }) => {
  const t = useTranslations("console.ai.keys");
  const [editing, setEditing] = useState<AiProvider | null>(null);
  const byProvider = new Map(credentials.map((c) => [c.provider, c]));

  return (
    <section className="border-border bg-card rounded-xs border p-4">
      <h2 className="font-display text-foreground flex items-center gap-2 text-lg">
        <KeyRound className="size-4" />
        {t("title")}
      </h2>
      <p className="text-muted-foreground mt-1 max-w-prose text-sm">{t("body")}</p>

      <ul className="mt-4 space-y-3">
        {AI_PROVIDERS.map(({ id, label }) => (
          <ProviderRow
            key={id}
            provider={id}
            label={label}
            credential={byProvider.get(id)}
            editing={editing === id}
            onEdit={() => setEditing(id)}
            onDone={() => setEditing(null)}
          />
        ))}
      </ul>
    </section>
  );
};

const ProviderRow = ({
  provider,
  label,
  credential,
  editing,
  onEdit,
  onDone,
}: {
  provider: AiProvider;
  label: string;
  credential: AiCredential | undefined;
  editing: boolean;
  onEdit: () => void;
  onDone: () => void;
}) => {
  const t = useTranslations("console.ai.keys");
  const formatDate = useFormatDate();
  const remove = useDeleteAiCredential();

  return (
    <li className="border-border rounded-xs border p-3">
      <div className="flex flex-wrap items-center gap-3">
        <span className="text-foreground min-w-0 flex-1 text-sm font-medium">{label}</span>
        {credential ? (
          <>
            <span className="mono-data text-muted-foreground text-xs">••••{credential.last4}</span>
            {credential.status === "valid" ? (
              <Badge variant="success">
                <CheckCircle2 className="size-3" />
                {credential.validatedAt
                  ? t("verifiedOn", { date: formatDate(credential.validatedAt) })
                  : t("verified")}
              </Badge>
            ) : (
              <Badge variant="outline">
                <AlertTriangle className="size-3" />
                {t.has(`status.${credential.status}` as "status.invalid")
                  ? t(`status.${credential.status}` as "status.invalid")
                  : credential.status}
              </Badge>
            )}
          </>
        ) : (
          <span className="text-muted-foreground text-xs">{t("notSet")}</span>
        )}
        {!editing && (
          <Button size="sm" variant="outline" onClick={onEdit}>
            {credential ? t("replace") : t("add")}
          </Button>
        )}
        {credential && !editing && (
          <ConfirmDestructive
            trigger={
              <Button
                size="sm"
                variant="ghost"
                disabled={remove.isPending}
                aria-label={t("remove", { provider: label })}
              >
                <Trash2 className="size-3.5" />
              </Button>
            }
            title={t("removeTitle", { provider: label })}
            description={t("removeBody")}
            mode="type"
            phrase={label}
            confirmLabel={t("removeConfirm")}
            pending={remove.isPending}
            onConfirm={() => remove.mutate({ provider })}
          />
        )}
      </div>

      {credential &&
        !editing &&
        (credential.endpoint || Object.keys(credential.models).length > 0) && (
          <p className="text-muted-foreground mt-2 text-xs">
            {credential.endpoint && <span className="mono-data">{credential.endpoint}</span>}
            {credential.endpoint && Object.keys(credential.models).length > 0 && " · "}
            {Object.entries(credential.models)
              .map(([tier, model]) => `${tier}: ${model}`)
              .join(" · ")}
          </p>
        )}

      {editing && <KeyForm provider={provider} credential={credential} onDone={onDone} />}
    </li>
  );
};

const KeyForm = ({
  provider,
  credential,
  onDone,
}: {
  provider: AiProvider;
  credential: AiCredential | undefined;
  onDone: () => void;
}) => {
  const t = useTranslations("console.ai.form");
  const tc = useTranslations("console.common");
  const put = usePutAiCredential();
  const azure = provider === "azure_openai";

  const [apiKey, setApiKey] = useState("");
  const [endpoint, setEndpoint] = useState(credential?.endpoint ?? "");
  const [standard, setStandard] = useState(credential?.models.standard ?? "");
  const [light, setLight] = useState(credential?.models.light ?? "");

  const canSave =
    apiKey.trim().length > 0 &&
    (!azure || (endpoint.trim().startsWith("https://") && standard.trim().length > 0));

  const save = () => {
    const models = {
      ...(standard.trim() ? { standard: standard.trim() } : {}),
      ...(light.trim() ? { light: light.trim() } : {}),
    };
    put.mutate(
      {
        provider,
        apiKey: apiKey.trim(),
        endpoint: azure ? endpoint.trim() : undefined,
        models,
      },
      { onSuccess: onDone },
    );
  };

  return (
    <div className="bg-muted/40 mt-3 space-y-3 rounded-xs p-3">
      <div className="grid gap-3 md:grid-cols-2">
        <div className="md:col-span-2">
          <Label htmlFor={`${provider}-key`}>{t("apiKey")}</Label>
          <Input
            id={`${provider}-key`}
            type="password"
            autoComplete="off"
            value={apiKey}
            onChange={(e) => setApiKey(e.target.value)}
            placeholder={credential ? t("pasteNew") : t("paste")}
          />
        </div>
        {azure && (
          <div className="md:col-span-2">
            <Label htmlFor={`${provider}-endpoint`}>{t("endpoint")}</Label>
            <Input
              id={`${provider}-endpoint`}
              value={endpoint}
              onChange={(e) => setEndpoint(e.target.value)}
              placeholder={AZURE_ENDPOINT_EXAMPLE}
            />
          </div>
        )}
        <div>
          <Label htmlFor={`${provider}-standard`}>
            {azure ? t("standardDeployment") : t("standardModel")}
          </Label>
          <Input
            id={`${provider}-standard`}
            value={standard}
            onChange={(e) => setStandard(e.target.value)}
            placeholder={azure ? t("required") : t("ourDefault")}
          />
        </div>
        <div>
          <Label htmlFor={`${provider}-light`}>
            {azure ? t("lightDeployment") : t("lightModel")}
          </Label>
          <Input
            id={`${provider}-light`}
            value={light}
            onChange={(e) => setLight(e.target.value)}
            placeholder={t("ourDefault")}
          />
        </div>
      </div>
      <p className="text-muted-foreground text-xs">{t("tiers")}</p>

      {put.error && <p className="text-danger text-xs">{put.error.message}</p>}

      <div className="flex flex-wrap gap-2">
        <Button size="sm" disabled={!canSave || put.isPending} onClick={save}>
          {put.isPending ? t("checking") : t("save")}
        </Button>
        <Button size="sm" variant="ghost" disabled={put.isPending} onClick={onDone}>
          {tc("cancel")}
        </Button>
      </div>
    </div>
  );
};

/* -------------------------------- preferred ------------------------------- */

const PreferredSection = ({
  preferred,
  credentials,
}: {
  preferred: AiProvider | null;
  credentials: AiCredential[];
}) => {
  const t = useTranslations("console.ai.preferred");
  const set = useSetPreferredAiProvider();
  const usable = credentials.filter((c) => c.status === "valid");

  if (usable.length < 2 && !preferred) {
    // With one key or none there is nothing to choose between.
    return null;
  }

  return (
    <section className="border-border bg-card rounded-xs border p-4">
      <h2 className="font-display text-foreground text-lg">{t("title")}</h2>
      <p className="text-muted-foreground mt-1 max-w-prose text-sm">{t("body")}</p>
      <select
        aria-label={t("title")}
        className="border-border bg-card focus-visible:ring-ring mt-3 h-9 w-full max-w-xs rounded-xs border px-3 text-sm focus-visible:ring-1 focus-visible:outline-none"
        value={preferred ?? ""}
        disabled={set.isPending}
        onChange={(e) => set.mutate({ provider: (e.target.value || null) as AiProvider | null })}
      >
        <option value="">{t("automatic")}</option>
        {usable.map((c) => (
          <option key={c.provider} value={c.provider}>
            {providerLabel(c.provider)}
          </option>
        ))}
        {preferred && !usable.some((c) => c.provider === preferred) && (
          <option value={preferred}>
            {t("unverified", { provider: providerLabel(preferred) })}
          </option>
        )}
      </select>
    </section>
  );
};
