"use client";

import { useFormatter, useTranslations } from "next-intl";
import { useEffect, useState, type ReactNode } from "react";
import { ShieldCheck } from "lucide-react";
import Link from "next/link";

import { useActiveOrg, usePermission } from "@datarango/auth";
import { useTabParam } from "@/hooks/use-tab-param";
import { DomainsAndSso } from "@/components/org-sso-settings";
import {
  Badge,
  Button,
  CountrySelect,
  Input,
  OrgNameHint,
  PageLayout,
  SHADE_STEPS,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Skeleton,
  Switch,
  TabList,
  TabPanel,
  Textarea,
  baseStepIndex,
  normalizeOrgName,
  orgNameOk,
  readableOn,
  shadeScale,
} from "@datarango/ui";
import {
  Field,
  FormSection,
  Notice,
  Permission,
  ToggleRow,
  useFormatDate,
  useFormatRelative,
} from "@/components/console-ui";
import {
  useOrgNameCheck,
  useOrgRoles,
  useOrgSettings,
  useUpdateOrgSettings,
  type OrgSettings,
  type OrgSettingsEdit,
} from "@/hooks/orgs";

const TAB_VALUES = [
  "general",
  "branding",
  "security",
  "notifications",
  "policy",
  "courses",
] as const;

/** Saved as written, so the stored values stay English; only their labels are translated. */
const SIZES = ["1–10", "11–50", "51–200", "201–1,000", "1,001–5,000", "5,000+"];
const INDUSTRIES = {
  education: "Education",
  financial: "Financial services",
  government: "Government",
  healthcare: "Healthcare",
  manufacturing: "Manufacturing",
  nonProfit: "Non-profit",
  retail: "Retail",
  technology: "Technology",
  telecoms: "Telecoms",
  other: "Other",
} as const;
/** Example addresses and links, the same in every language. */
const EXAMPLE = {
  website: "https://acme.com",
  billingEmail: "finance@acme.com",
  logo: "https://acme.com/logo.png",
  policy: "https://acme.com/policies/learning",
};

/** Organization settings, one tab per area. Each tab saves on its own. */

export default function SettingsPage() {
  const { activeOrgId } = useActiveOrg();
  const t = useTranslations("console.settings");
  const tc = useTranslations("console.common");
  const formatRelative = useFormatRelative();
  const [tab, setTab] = useTabParam(TAB_VALUES, "general");
  const canManage = usePermission("org.settings.manage");
  const orgId = canManage ? activeOrgId : null;
  const { data: settings, isLoading } = useOrgSettings(orgId);
  const { data: roles } = useOrgRoles(orgId);

  if (!activeOrgId) {
    return (
      <PageLayout title={t("title")} subtitle={t("pickOrg")}>
        <Notice title={tc("noOrg")} body={tc("noOrgHint")} />
      </PageLayout>
    );
  }

  if (!canManage) {
    return (
      <PageLayout title={t("title")} subtitle={t("subtitleShort")}>
        <Notice
          icon={<ShieldCheck className="text-muted-foreground mx-auto size-8" strokeWidth={1.5} />}
          title={t("cantManage")}
          body={t.rich("needs", { p: () => <Permission name="org.settings.manage" /> })}
        />
      </PageLayout>
    );
  }

  const facts = settings?.facts;

  return (
    <PageLayout
      title={t("title")}
      subtitle={
        facts?.updatedAt
          ? facts.updatedBy
            ? t("changedBy", { when: formatRelative(facts.updatedAt), who: facts.updatedBy })
            : t("changed", { when: formatRelative(facts.updatedAt) })
          : t("subtitle")
      }
    >
      {isLoading || !settings ? (
        <Skeleton skeleton="page" />
      ) : (
        <div>
          <TabList
            activeTab={tab}
            onTabChange={setTab}
            tabs={TAB_VALUES.map((value) => ({ value, label: t(`tabs.${value}`) }))}
            tabListClassName="flex-wrap"
          />
          <TabPanel selected={tab} value="general" innerClassName="mt-5 space-y-4" animated={false}>
            <GeneralTab orgId={activeOrgId} settings={settings} />
          </TabPanel>
          <TabPanel
            selected={tab}
            value="branding"
            innerClassName="mt-5 space-y-4"
            animated={false}
          >
            <BrandingTab orgId={activeOrgId} settings={settings} />
          </TabPanel>
          <TabPanel
            selected={tab}
            value="security"
            innerClassName="mt-5 space-y-4"
            animated={false}
          >
            <SecurityTab orgId={activeOrgId} settings={settings} />
            <DomainsAndSso orgId={activeOrgId} roles={(roles ?? []).map((r) => r.name)} />
          </TabPanel>
          <TabPanel
            selected={tab}
            value="notifications"
            innerClassName="mt-5 space-y-4"
            animated={false}
          >
            <NotificationsTab orgId={activeOrgId} settings={settings} />
          </TabPanel>
          <TabPanel selected={tab} value="policy" innerClassName="mt-5 space-y-4" animated={false}>
            <PolicyTab orgId={activeOrgId} settings={settings} />
          </TabPanel>
          <TabPanel selected={tab} value="courses" innerClassName="mt-5 space-y-4" animated={false}>
            <CoursesTab orgId={activeOrgId} settings={settings} />
          </TabPanel>
        </div>
      )}
    </PageLayout>
  );
}

type Section = Exclude<keyof OrgSettings, "facts">;

/**
 * A draft of one section, seeded from the server and re-seeded when it
 * changes, with a save that sends only that section.
 */
const useSection = <K extends Section>(orgId: string, settings: OrgSettings, key: K) => {
  const update = useUpdateOrgSettings(orgId);
  const saved = settings[key];
  const [draft, setDraft] = useState(saved);
  useEffect(() => setDraft(saved), [saved]);

  const dirty = JSON.stringify(draft) !== JSON.stringify(saved);
  const set = <F extends keyof OrgSettings[K]>(field: F, value: OrgSettings[K][F]) =>
    setDraft((d) => ({ ...d, [field]: value }));
  const save = () => update.mutate({ [key]: draft } as OrgSettingsEdit);
  const reset = () => setDraft(saved);

  return { draft, set, save, reset, dirty, pending: update.isPending };
};

const SaveBar = ({
  dirty,
  pending,
  onSave,
  onReset,
  disabled,
}: {
  dirty: boolean;
  pending: boolean;
  onSave: () => void;
  onReset: () => void;
  disabled?: boolean;
}) => {
  const t = useTranslations("console.settings.saveBar");
  const tc = useTranslations("console.common");
  return (
    <div className="flex items-center justify-end gap-2">
      {dirty && <span className="text-muted-foreground me-auto text-sm">{t("unsaved")}</span>}
      <Button variant="ghost" disabled={!dirty || pending} onClick={onReset}>
        {t("discard")}
      </Button>
      <Button disabled={!dirty || pending || disabled} onClick={onSave}>
        {pending ? tc("saving") : t("save")}
      </Button>
    </div>
  );
};

const blank = (v: string) => (v.trim() === "" ? null : v);

/* --------------------------------- general -------------------------------- */

const GeneralTab = ({ orgId, settings }: { orgId: string; settings: OrgSettings }) => {
  const t = useTranslations("console.settings.general");
  const formatDate = useFormatDate();
  const s = useSection(orgId, settings, "general");
  const d = s.draft;
  const nameStatus = useOrgNameCheck(d.name, { orgId, currentName: settings.general.name });
  const text = (field: Exclude<keyof typeof d, "name">) => ({
    value: d[field] ?? "",
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      s.set(field, blank(e.target.value)),
  });

  return (
    <>
      <FormSection title={t("org")} description={t("orgHint")}>
        <Field
          label={t("name")}
          htmlFor="g-name"
          hint={<OrgNameHint name={d.name} status={nameStatus} />}
        >
          <Input
            id="g-name"
            value={d.name}
            aria-invalid={nameStatus.state === "taken" || nameStatus.state === "invalid"}
            onChange={(e) => s.set("name", e.target.value)}
            onBlur={() => s.set("name", normalizeOrgName(d.name))}
          />
        </Field>
        <Field label={t("website")} htmlFor="g-web">
          <Input id="g-web" placeholder={EXAMPLE.website} {...text("website")} />
        </Field>
        <Field label={t("industry")}>
          <Select value={d.industry ?? ""} onValueChange={(v) => s.set("industry", v || null)}>
            <SelectTrigger className="w-full" aria-label={t("industry")}>
              <SelectValue placeholder={t("chooseOne")} />
            </SelectTrigger>
            <SelectContent>
              {Object.entries(INDUSTRIES).map(([key, value]) => (
                <SelectItem key={key} value={value}>
                  {t(`industries.${key as keyof typeof INDUSTRIES}`)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
        <Field label={t("size")}>
          <Select value={d.size ?? ""} onValueChange={(v) => s.set("size", v || null)}>
            <SelectTrigger className="w-full" aria-label={t("size")}>
              <SelectValue placeholder={t("sizePlaceholder")} />
            </SelectTrigger>
            <SelectContent>
              {SIZES.map((i) => (
                <SelectItem key={i} value={i}>
                  {t("sizePeople", { size: i })}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
      </FormSection>

      <FormSection title={t("contact")} description={t("contactHint")}>
        <Field label={t("billingEmail")} htmlFor="g-bill">
          <Input
            id="g-bill"
            type="email"
            placeholder={EXAMPLE.billingEmail}
            {...text("billingEmail")}
          />
        </Field>
        <Field label={t("phone")} htmlFor="g-phone">
          <Input id="g-phone" type="tel" {...text("phone")} />
        </Field>
        <Field label={t("country")} htmlFor="g-country">
          <CountrySelect
            id="g-country"
            value={d.country}
            onChange={(iso2) => s.set("country", iso2)}
          />
        </Field>
        <Field label={t("taxId")} htmlFor="g-tax">
          <Input id="g-tax" {...text("taxId")} />
        </Field>
        <Field label={t("address")} htmlFor="g-address" span="full">
          <Textarea id="g-address" className="min-h-20" {...text("address")} />
        </Field>
      </FormSection>

      <FormSection title={t("about")} cols={3}>
        <Fact label={t("shortName")} value={settings.facts.slug} mono />
        <Fact label={t("created")} value={formatDate(settings.facts.createdAt)} />
        <Fact label={t("activeMembers")} value={String(settings.facts.activeMembers)} />
      </FormSection>

      <SaveBar
        dirty={s.dirty}
        pending={s.pending}
        onSave={s.save}
        onReset={s.reset}
        disabled={!orgNameOk(nameStatus)}
      />
    </>
  );
};

const Fact = ({ label, value, mono }: { label: string; value: ReactNode; mono?: boolean }) => (
  <div>
    <p className="text-muted-foreground text-xs">{label}</p>
    <p
      className={
        mono ? "mono-data text-foreground mt-0.5 text-sm" : "text-foreground mt-0.5 text-sm"
      }
    >
      {value}
    </p>
  </div>
);

/* -------------------------------- branding -------------------------------- */

const HEX = /^#[0-9a-fA-F]{6}$/;

const BrandingTab = ({ orgId, settings }: { orgId: string; settings: OrgSettings }) => {
  const t = useTranslations("console.settings.branding");
  const s = useSection(orgId, settings, "branding");
  const { logoUrl, primaryColor, secondaryColor } = s.draft;
  const logoValid = !logoUrl || logoUrl.startsWith("https://");
  const primaryValid = !primaryColor || HEX.test(primaryColor);
  const secondaryValid = !secondaryColor || HEX.test(secondaryColor);
  const name = settings.general.name;

  return (
    <>
      <FormSection title={t("logo")} description={t("logoHint")} cols={1}>
        <Field
          label={t("logoUrl")}
          htmlFor="b-logo"
          hint={logoValid ? t("logoUrlHint") : t("https")}
        >
          <Input
            id="b-logo"
            placeholder={EXAMPLE.logo}
            value={logoUrl ?? ""}
            aria-invalid={!logoValid || undefined}
            onChange={(e) => s.set("logoUrl", blank(e.target.value))}
          />
        </Field>
      </FormSection>

      <FormSection title={t("colors")} description={t("colorsHint")}>
        <ColorField
          id="b-primary"
          label={t("primary")}
          hint={t("primaryHint")}
          value={primaryColor}
          valid={primaryValid}
          onChange={(v) => s.set("primaryColor", v)}
        />
        <ColorField
          id="b-secondary"
          label={t("secondary")}
          hint={t("secondaryHint")}
          value={secondaryColor}
          valid={secondaryValid}
          onChange={(v) => s.set("secondaryColor", v)}
        />
      </FormSection>

      <FormSection title={t("preview")} cols={1}>
        <div className="flex items-center gap-3">
          {logoUrl && logoValid ? (
            // eslint-disable-next-line @next/next/no-img-element -- any https host the org chooses
            <img
              src={logoUrl}
              alt=""
              className="border-border size-10 rounded-sm border object-contain"
            />
          ) : (
            <span
              className="bg-muted text-foreground grid size-10 place-items-center rounded-sm font-semibold"
              style={
                primaryColor && primaryValid
                  ? { backgroundColor: primaryColor, color: readableOn(primaryColor) }
                  : undefined
              }
            >
              {name.charAt(0).toUpperCase()}
            </span>
          )}
          <div>
            <p className="text-foreground text-sm font-medium">{name}</p>
            <p className="text-muted-foreground text-xs">{t("organization")}</p>
          </div>
        </div>
        {primaryColor && primaryValid && (
          <Swatches label={t("primaryShort")} color={primaryColor} />
        )}
        {secondaryColor && secondaryValid && (
          <Swatches label={t("secondaryShort")} color={secondaryColor} />
        )}
        {!primaryColor && !secondaryColor && (
          <p className="text-muted-foreground text-sm">{t("noColors")}</p>
        )}
      </FormSection>

      <SaveBar
        dirty={s.dirty}
        pending={s.pending}
        onSave={s.save}
        onReset={s.reset}
        disabled={!logoValid || !primaryValid || !secondaryValid}
      />
    </>
  );
};

const ColorField = ({
  id,
  label,
  hint,
  value,
  valid,
  onChange,
}: {
  id: string;
  label: string;
  hint: string;
  value: string | null;
  valid: boolean;
  onChange: (value: string | null) => void;
}) => {
  const t = useTranslations("console.settings.branding");
  return (
    <Field label={label} htmlFor={id} hint={valid ? hint : t("hexHint")}>
      <div className="flex gap-2">
        <input
          type="color"
          aria-label={t("pick", { label })}
          className="border-border h-10 w-12 shrink-0 cursor-pointer rounded-xs border bg-transparent p-1"
          value={value && HEX.test(value) ? value : "#3b5bdb"}
          onChange={(e) => onChange(e.target.value)}
        />
        <Input
          id={id}
          placeholder={t("default")}
          value={value ?? ""}
          aria-invalid={!valid || undefined}
          onChange={(e) => onChange(blank(e.target.value))}
        />
        {value && (
          <Button type="button" variant="ghost" onClick={() => onChange(null)}>
            {t("reset")}
          </Button>
        )}
      </div>
    </Field>
  );
};

/** The generated 50–950 scale, with the org's own color marked. */
const Swatches = ({ label, color }: { label: string; color: string }) => {
  const scale = shadeScale(color);
  const own = SHADE_STEPS[baseStepIndex(color)];
  return (
    <div>
      <p className="text-muted-foreground mb-1.5 text-xs">{label}</p>
      <div className="grid grid-cols-11 overflow-hidden rounded-xs">
        {SHADE_STEPS.map((step) => (
          <div
            key={step}
            className="flex h-12 flex-col items-center justify-end pb-1"
            style={{ backgroundColor: scale[step], color: readableOn(scale[step]) }}
            title={`${step}: ${scale[step]}`}
          >
            <span className="font-mono text-[0.625rem]">
              {step}
              {step === own ? " •" : ""}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
};

/* -------------------------------- security -------------------------------- */

const SecurityTab = ({ orgId, settings }: { orgId: string; settings: OrgSettings }) => {
  const t = useTranslations("console.settings.security");
  const s = useSection(orgId, settings, "security");
  const { facts } = settings;
  const d = s.draft;
  const expiryValid =
    Number.isInteger(d.inviteExpiryDays) &&
    d.inviteExpiryDays >= facts.minInviteExpiryDays &&
    d.inviteExpiryDays <= facts.maxInviteExpiryDays;

  return (
    <>
      <FormSection title={t("joining")} description={t("joiningHint")}>
        <ToggleRow
          title={t("verifiedOnly")}
          description={
            facts.verifiedDomains > 0
              ? t("verifiedOnlyHint", { count: facts.verifiedDomains })
              : t("verifyFirst")
          }
          control={
            <Switch
              aria-label={t("verifiedOnly")}
              checked={d.invitesVerifiedDomainsOnly}
              disabled={facts.verifiedDomains === 0 && !d.invitesVerifiedDomainsOnly}
              onCheckedChange={(v) => s.set("invitesVerifiedDomainsOnly", v)}
            />
          }
        />
        <Field
          label={t("expiry")}
          htmlFor="s-expiry"
          hint={t("expiryHint", { min: facts.minInviteExpiryDays, max: facts.maxInviteExpiryDays })}
        >
          <Input
            id="s-expiry"
            type="number"
            min={facts.minInviteExpiryDays}
            max={facts.maxInviteExpiryDays}
            className="max-w-32"
            value={d.inviteExpiryDays}
            aria-invalid={!expiryValid || undefined}
            onChange={(e) => s.set("inviteExpiryDays", Number(e.target.value))}
          />
        </Field>
      </FormSection>

      <FormSection title={t("signIn")} cols={1}>
        <ToggleRow
          title={t("requireSso")}
          description={facts.ssoEnabled ? t("requireSsoHint") : t("ssoFirst")}
          control={
            <Switch
              aria-label={t("requireSso")}
              checked={d.requireSso}
              disabled={!facts.ssoEnabled && !d.requireSso}
              onCheckedChange={(v) => s.set("requireSso", v)}
            />
          }
        />
      </FormSection>

      <SaveBar
        dirty={s.dirty}
        pending={s.pending}
        onSave={s.save}
        onReset={s.reset}
        disabled={!expiryValid}
      />
    </>
  );
};

/* ------------------------------ notifications ----------------------------- */

const NotificationsTab = ({ orgId, settings }: { orgId: string; settings: OrgSettings }) => {
  const t = useTranslations("console.settings.notifications");
  const s = useSection(orgId, settings, "notifications");
  const d = s.draft;
  const row = (field: keyof typeof d, title: string, description: string) => (
    <ToggleRow
      title={title}
      description={description}
      control={
        <Switch aria-label={title} checked={d[field]} onCheckedChange={(v) => s.set(field, v)} />
      }
    />
  );

  return (
    <>
      <FormSection title={t("invitations")} cols={1}>
        {row("sendInviteEmails", t("emailInvites"), t("emailInvitesHint"))}
      </FormSection>
      <FormSection title={t("admins")} description={t("adminsHint")} cols={1}>
        <div className="divide-border divide-y">
          {row("notifyAdminsOnJoin", t("joins"), t("joinsHint"))}
          {row("notifyAdminsOnLeave", t("removed"), t("removedHint"))}
        </div>
      </FormSection>
      <FormSection title={t("members")} cols={1}>
        {row("notifyMemberOnRoleChange", t("roleChanges"), t("roleChangesHint"))}
      </FormSection>
      <SaveBar dirty={s.dirty} pending={s.pending} onSave={s.save} onReset={s.reset} />
    </>
  );
};

/* --------------------------------- policy --------------------------------- */

const POLICY_MAX = 10_000;

const PolicyTab = ({ orgId, settings }: { orgId: string; settings: OrgSettings }) => {
  const t = useTranslations("console.settings.policy");
  const format = useFormatter();
  const formatDate = useFormatDate();
  const s = useSection(orgId, settings, "policy");
  const d = s.draft;
  const { facts } = settings;
  const hasPolicy = !!d.policyText?.trim() || !!d.policyUrl?.trim();
  const urlValid = !d.policyUrl || d.policyUrl.startsWith("https://");
  const tooLong = (d.policyText?.length ?? 0) > POLICY_MAX;

  return (
    <>
      <FormSection title={t("title")} description={t("description")} cols={1}>
        <Field
          label={t("text")}
          htmlFor="p-text"
          hint={t("characters", {
            used: format.number(d.policyText?.length ?? 0),
            max: format.number(POLICY_MAX),
          })}
        >
          <Textarea
            id="p-text"
            className="min-h-56"
            placeholder={t("textPlaceholder")}
            value={d.policyText ?? ""}
            aria-invalid={tooLong || undefined}
            onChange={(e) => s.set("policyText", blank(e.target.value))}
          />
        </Field>
        <Field label={t("link")} htmlFor="p-url" hint={urlValid ? undefined : t("https")}>
          <Input
            id="p-url"
            placeholder={EXAMPLE.policy}
            value={d.policyUrl ?? ""}
            aria-invalid={!urlValid || undefined}
            onChange={(e) => s.set("policyUrl", blank(e.target.value))}
          />
        </Field>
        <ToggleRow
          title={t("require")}
          description={hasPolicy ? t("requireHint") : t("addFirst")}
          control={
            <Switch
              aria-label={t("require")}
              checked={d.requirePolicyAcceptance}
              disabled={!hasPolicy && !d.requirePolicyAcceptance}
              onCheckedChange={(v) => s.set("requirePolicyAcceptance", v)}
            />
          }
        />
      </FormSection>

      {facts.policyUpdatedAt && (
        <FormSection title={t("acceptance")} cols={3}>
          <Fact label={t("lastUpdated")} value={formatDate(facts.policyUpdatedAt)} />
          <Fact
            label={t("acceptedBy")}
            value={t("acceptedValue", {
              accepted: facts.membersAcceptedPolicy,
              count: facts.activeMembers,
            })}
          />
          <Fact
            label={t("status")}
            value={
              settings.policy.requirePolicyAcceptance ? (
                <Badge appearance="soft" tone="success">
                  {t("required")}
                </Badge>
              ) : (
                <Badge appearance="outline" tone="neutral">
                  {t("notRequired")}
                </Badge>
              )
            }
          />
        </FormSection>
      )}

      <SaveBar
        dirty={s.dirty}
        pending={s.pending}
        onSave={s.save}
        onReset={s.reset}
        disabled={!urlValid || tooLong || (d.requirePolicyAcceptance && !hasPolicy)}
      />
    </>
  );
};

/* --------------------------------- courses -------------------------------- */

const CoursesTab = ({ orgId, settings }: { orgId: string; settings: OrgSettings }) => {
  const t = useTranslations("console.settings.courses");
  const s = useSection(orgId, settings, "courses");
  return (
    <>
      <FormSection
        title={t("own")}
        description={t("ownHint")}
        cols={1}
        action={
          <Button asChild variant="outline" size="sm">
            <Link href="/courses">{t("manage")}</Link>
          </Button>
        }
      >
        <p className="text-muted-foreground text-sm">
          {t.rich("who", { p: () => <Permission name="org.courses.manage" /> })}
        </p>
      </FormSection>
      <FormSection title={t("catalog")} cols={1}>
        <ToggleRow
          title={t("allowCatalog")}
          description={t("allowCatalogHint")}
          control={
            <Switch
              aria-label={t("allowCatalog")}
              checked={s.draft.allowPlatformCourses}
              onCheckedChange={(v) => s.set("allowPlatformCourses", v)}
            />
          }
        />
      </FormSection>
      <SaveBar dirty={s.dirty} pending={s.pending} onSave={s.save} onReset={s.reset} />
    </>
  );
};
