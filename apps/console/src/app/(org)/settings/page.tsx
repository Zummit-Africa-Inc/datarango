"use client";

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
  normalizeOrgName,
  orgNameOk,
  PageLayout,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Skeleton,
  Switch,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  SHADE_STEPS,
  Textarea,
  baseStepIndex,
  readableOn,
  shadeScale,
} from "@datarango/ui";
import {
  Field,
  FormSection,
  Notice,
  Permission,
  ToggleRow,
  formatDate,
  formatRelative,
} from "@/components/console-ui";
import {
  useOrgNameCheck,
  useOrgRoles,
  useOrgSettings,
  useUpdateOrgSettings,
  type OrgSettings,
  type OrgSettingsEdit,
} from "@/hooks/orgs";

const TABS = [
  { value: "general", label: "General" },
  { value: "branding", label: "Branding" },
  { value: "security", label: "Security" },
  { value: "notifications", label: "Notifications" },
  { value: "policy", label: "Policy" },
  { value: "courses", label: "Courses" },
] as const;

const SIZES = ["1–10", "11–50", "51–200", "201–1,000", "1,001–5,000", "5,000+"];
const INDUSTRIES = [
  "Education",
  "Financial services",
  "Government",
  "Healthcare",
  "Manufacturing",
  "Non-profit",
  "Retail",
  "Technology",
  "Telecoms",
  "Other",
];

/** Organization settings, one tab per area. Each tab saves on its own. */
const TAB_VALUES = TABS.map((t) => t.value);

export default function SettingsPage() {
  const { activeOrgId } = useActiveOrg();
  const [tab, setTab] = useTabParam(TAB_VALUES, "general");
  const canManage = usePermission("org.settings.manage");
  const orgId = canManage ? activeOrgId : null;
  const { data: settings, isLoading } = useOrgSettings(orgId);
  const { data: roles } = useOrgRoles(orgId);

  if (!activeOrgId) {
    return (
      <PageLayout title="Settings" subtitle="Pick an organization to manage its settings.">
        <Notice title="No organization selected" body="Switch to an organization first." />
      </PageLayout>
    );
  }

  if (!canManage) {
    return (
      <PageLayout title="Settings" subtitle="Organization settings">
        <Notice
          icon={<ShieldCheck className="text-muted-foreground mx-auto size-8" strokeWidth={1.5} />}
          title="You don't manage this organization"
          body={
            <>
              Settings need <Permission name="org.settings.manage" />. An owner can grant it from
              Roles.
            </>
          }
        />
      </PageLayout>
    );
  }

  const facts = settings?.facts;

  return (
    <PageLayout
      title="Settings"
      subtitle={
        facts?.updatedAt
          ? `Last changed ${formatRelative(facts.updatedAt)}${facts.updatedBy ? ` by ${facts.updatedBy}` : ""}.`
          : "How this organization looks, who can join, and what it emails."
      }
    >
      {isLoading || !settings ? (
        <Skeleton skeleton="page" />
      ) : (
        <Tabs value={tab} onValueChange={setTab}>
          <TabsList className="flex-wrap">
            {TABS.map((t) => (
              <TabsTrigger key={t.value} value={t.value}>
                {t.label}
              </TabsTrigger>
            ))}
          </TabsList>
          <TabsContent value="general" className="mt-5 space-y-4">
            <GeneralTab orgId={activeOrgId} settings={settings} />
          </TabsContent>
          <TabsContent value="branding" className="mt-5 space-y-4">
            <BrandingTab orgId={activeOrgId} settings={settings} />
          </TabsContent>
          <TabsContent value="security" className="mt-5 space-y-4">
            <SecurityTab orgId={activeOrgId} settings={settings} />
            <DomainsAndSso orgId={activeOrgId} roles={(roles ?? []).map((r) => r.name)} />
          </TabsContent>
          <TabsContent value="notifications" className="mt-5 space-y-4">
            <NotificationsTab orgId={activeOrgId} settings={settings} />
          </TabsContent>
          <TabsContent value="policy" className="mt-5 space-y-4">
            <PolicyTab orgId={activeOrgId} settings={settings} />
          </TabsContent>
          <TabsContent value="courses" className="mt-5 space-y-4">
            <CoursesTab orgId={activeOrgId} settings={settings} />
          </TabsContent>
        </Tabs>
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
}) => (
  <div className="flex items-center justify-end gap-2">
    {dirty && <span className="text-muted-foreground mr-auto text-sm">Unsaved changes</span>}
    <Button variant="ghost" disabled={!dirty || pending} onClick={onReset}>
      Discard
    </Button>
    <Button disabled={!dirty || pending || disabled} onClick={onSave}>
      {pending ? "Saving…" : "Save changes"}
    </Button>
  </div>
);

const blank = (v: string) => (v.trim() === "" ? null : v);

/* --------------------------------- general -------------------------------- */

const GeneralTab = ({ orgId, settings }: { orgId: string; settings: OrgSettings }) => {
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
      <FormSection title="Organization" description="How the organization appears to members.">
        <Field
          label="Name"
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
        <Field label="Website" htmlFor="g-web">
          <Input id="g-web" placeholder="https://acme.com" {...text("website")} />
        </Field>
        <Field label="Industry">
          <Select value={d.industry ?? ""} onValueChange={(v) => s.set("industry", v || null)}>
            <SelectTrigger className="w-full" aria-label="Industry">
              <SelectValue placeholder="Choose one" />
            </SelectTrigger>
            <SelectContent>
              {INDUSTRIES.map((i) => (
                <SelectItem key={i} value={i}>
                  {i}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
        <Field label="Size">
          <Select value={d.size ?? ""} onValueChange={(v) => s.set("size", v || null)}>
            <SelectTrigger className="w-full" aria-label="Size">
              <SelectValue placeholder="Number of people" />
            </SelectTrigger>
            <SelectContent>
              {SIZES.map((i) => (
                <SelectItem key={i} value={i}>
                  {i} people
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
      </FormSection>

      <FormSection
        title="Contact and billing details"
        description="Used on invoices and by our support team."
      >
        <Field label="Billing email" htmlFor="g-bill">
          <Input
            id="g-bill"
            type="email"
            placeholder="finance@acme.com"
            {...text("billingEmail")}
          />
        </Field>
        <Field label="Phone" htmlFor="g-phone">
          <Input id="g-phone" type="tel" {...text("phone")} />
        </Field>
        <Field label="Country" htmlFor="g-country">
          <CountrySelect
            id="g-country"
            value={d.country}
            onChange={(iso2) => s.set("country", iso2)}
          />
        </Field>
        <Field label="Tax ID" htmlFor="g-tax">
          <Input id="g-tax" {...text("taxId")} />
        </Field>
        <Field label="Address" htmlFor="g-address" span="full">
          <Textarea id="g-address" className="min-h-20" {...text("address")} />
        </Field>
      </FormSection>

      <FormSection title="About" cols={3}>
        <Fact label="Short name" value={settings.facts.slug} mono />
        <Fact label="Created" value={formatDate(settings.facts.createdAt)} />
        <Fact label="Active members" value={String(settings.facts.activeMembers)} />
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
    <p className={mono ? "mono-data text-ink mt-0.5 text-sm" : "text-ink mt-0.5 text-sm"}>
      {value}
    </p>
  </div>
);

/* -------------------------------- branding -------------------------------- */

const HEX = /^#[0-9a-fA-F]{6}$/;

const BrandingTab = ({ orgId, settings }: { orgId: string; settings: OrgSettings }) => {
  const s = useSection(orgId, settings, "branding");
  const { logoUrl, primaryColor, secondaryColor } = s.draft;
  const logoValid = !logoUrl || logoUrl.startsWith("https://");
  const primaryValid = !primaryColor || HEX.test(primaryColor);
  const secondaryValid = !secondaryColor || HEX.test(secondaryColor);
  const name = settings.general.name;

  return (
    <>
      <FormSection
        title="Logo"
        description="Shown in the console's organization switcher and on invitation pages."
        cols={1}
      >
        <Field
          label="Logo URL"
          htmlFor="b-logo"
          hint={logoValid ? "An https image link, ideally square." : "Must start with https://"}
        >
          <Input
            id="b-logo"
            placeholder="https://acme.com/logo.png"
            value={logoUrl ?? ""}
            aria-invalid={!logoValid || undefined}
            onChange={(e) => s.set("logoUrl", blank(e.target.value))}
          />
        </Field>
      </FormSection>

      <FormSection
        title="Colors"
        description="Replace the console's colors for everyone in this organization. We build a full range of shades from each, for light and dark mode."
      >
        <ColorField
          id="b-primary"
          label="Primary color"
          hint="Buttons, links, focus rings and highlights."
          value={primaryColor}
          valid={primaryValid}
          onChange={(v) => s.set("primaryColor", v)}
        />
        <ColorField
          id="b-secondary"
          label="Secondary color"
          hint="Accents and the second color in charts."
          value={secondaryColor}
          valid={secondaryValid}
          onChange={(v) => s.set("secondaryColor", v)}
        />
      </FormSection>

      <FormSection title="Preview" cols={1}>
        <div className="flex items-center gap-3">
          {logoUrl && logoValid ? (
            // eslint-disable-next-line @next/next/no-img-element -- any https host the org chooses
            <img
              src={logoUrl}
              alt=""
              className="border-hairline size-10 rounded-sm border object-contain"
            />
          ) : (
            <span
              className="bg-muted text-ink grid size-10 place-items-center rounded-sm font-semibold"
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
            <p className="text-ink text-sm font-medium">{name}</p>
            <p className="text-muted-foreground text-xs">Organization</p>
          </div>
        </div>
        {primaryColor && primaryValid && <Swatches label="Primary" color={primaryColor} />}
        {secondaryColor && secondaryValid && <Swatches label="Secondary" color={secondaryColor} />}
        {!primaryColor && !secondaryColor && (
          <p className="text-muted-foreground text-sm">
            No colors set, so members see Datarango&apos;s default colors.
          </p>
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
}) => (
  <Field label={label} htmlFor={id} hint={valid ? hint : "Use #rrggbb."}>
    <div className="flex gap-2">
      <input
        type="color"
        aria-label={`Pick the ${label.toLowerCase()}`}
        className="border-hairline h-10 w-12 shrink-0 cursor-pointer rounded-xs border bg-transparent p-1"
        value={value && HEX.test(value) ? value : "#3b5bdb"}
        onChange={(e) => onChange(e.target.value)}
      />
      <Input
        id={id}
        placeholder="Default"
        value={value ?? ""}
        aria-invalid={!valid || undefined}
        onChange={(e) => onChange(blank(e.target.value))}
      />
      {value && (
        <Button type="button" variant="ghost" onClick={() => onChange(null)}>
          Reset
        </Button>
      )}
    </div>
  </Field>
);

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
  const s = useSection(orgId, settings, "security");
  const { facts } = settings;
  const d = s.draft;
  const expiryValid =
    Number.isInteger(d.inviteExpiryDays) &&
    d.inviteExpiryDays >= facts.minInviteExpiryDays &&
    d.inviteExpiryDays <= facts.maxInviteExpiryDays;

  return (
    <>
      <FormSection
        title="Joining"
        description="Who can be invited, and for how long an invitation works."
      >
        <ToggleRow
          title="Only invite people from verified domains"
          description={
            facts.verifiedDomains > 0
              ? `Invitations must go to an address at one of your ${facts.verifiedDomains} verified ${facts.verifiedDomains === 1 ? "domain" : "domains"}.`
              : "Verify a domain below first."
          }
          control={
            <Switch
              aria-label="Only invite people from verified domains"
              checked={d.invitesVerifiedDomainsOnly}
              disabled={facts.verifiedDomains === 0 && !d.invitesVerifiedDomainsOnly}
              onCheckedChange={(v) => s.set("invitesVerifiedDomainsOnly", v)}
            />
          }
        />
        <Field
          label="Invitations expire after (days)"
          htmlFor="s-expiry"
          hint={`Between ${facts.minInviteExpiryDays} and ${facts.maxInviteExpiryDays} days. Applies to new invitations.`}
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

      <FormSection title="Sign-in" cols={1}>
        <ToggleRow
          title="Require single sign-on"
          description={
            facts.ssoEnabled
              ? "Members with an address at your verified domains must sign in through your identity provider. Passwords and social sign-in are refused for them."
              : "Set up and turn on single sign-on below first."
          }
          control={
            <Switch
              aria-label="Require single sign-on"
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
      <FormSection title="Invitations" cols={1}>
        {row(
          "sendInviteEmails",
          "Email invitations",
          "Send each invitation by email. When off, you share the link yourself from Members.",
        )}
      </FormSection>
      <FormSection
        title="Owners and admins"
        description="Sent to everyone with the owner or admin role."
        cols={1}
      >
        <div className="divide-hairline divide-y">
          {row("notifyAdminsOnJoin", "Someone joins", "When a person accepts an invitation.")}
          {row(
            "notifyAdminsOnLeave",
            "Someone is removed",
            "When a member is removed from the organization.",
          )}
        </div>
      </FormSection>
      <FormSection title="Members" cols={1}>
        {row(
          "notifyMemberOnRoleChange",
          "Their role changes",
          "Tell a member when their role is changed.",
        )}
      </FormSection>
      <SaveBar dirty={s.dirty} pending={s.pending} onSave={s.save} onReset={s.reset} />
    </>
  );
};

/* --------------------------------- policy --------------------------------- */

const POLICY_MAX = 10_000;

const PolicyTab = ({ orgId, settings }: { orgId: string; settings: OrgSettings }) => {
  const s = useSection(orgId, settings, "policy");
  const d = s.draft;
  const { facts } = settings;
  const hasPolicy = !!d.policyText?.trim() || !!d.policyUrl?.trim();
  const urlValid = !d.policyUrl || d.policyUrl.startsWith("https://");
  const tooLong = (d.policyText?.length ?? 0) > POLICY_MAX;

  return (
    <>
      <FormSection
        title="Acceptable use policy"
        description="What members agree to when they join. Write it here, link to it, or both."
        cols={1}
      >
        <Field
          label="Policy text"
          htmlFor="p-text"
          hint={`${(d.policyText?.length ?? 0).toLocaleString()} / ${POLICY_MAX.toLocaleString()} characters`}
        >
          <Textarea
            id="p-text"
            className="min-h-56"
            placeholder="Be respectful. Don't share assessment answers. Your progress is visible to managers."
            value={d.policyText ?? ""}
            aria-invalid={tooLong || undefined}
            onChange={(e) => s.set("policyText", blank(e.target.value))}
          />
        </Field>
        <Field
          label="Or link to it"
          htmlFor="p-url"
          hint={urlValid ? undefined : "Must start with https://"}
        >
          <Input
            id="p-url"
            placeholder="https://acme.com/policies/learning"
            value={d.policyUrl ?? ""}
            aria-invalid={!urlValid || undefined}
            onChange={(e) => s.set("policyUrl", blank(e.target.value))}
          />
        </Field>
        <ToggleRow
          title="Require acceptance to join"
          description={
            hasPolicy
              ? "People must tick that they accept the policy before their invitation goes through."
              : "Add the policy text or a link first."
          }
          control={
            <Switch
              aria-label="Require acceptance to join"
              checked={d.requirePolicyAcceptance}
              disabled={!hasPolicy && !d.requirePolicyAcceptance}
              onCheckedChange={(v) => s.set("requirePolicyAcceptance", v)}
            />
          }
        />
      </FormSection>

      {facts.policyUpdatedAt && (
        <FormSection title="Acceptance" cols={3}>
          <Fact label="Last updated" value={formatDate(facts.policyUpdatedAt)} />
          <Fact
            label="Accepted by"
            value={`${facts.membersAcceptedPolicy} of ${facts.activeMembers} members`}
          />
          <Fact
            label="Status"
            value={
              settings.policy.requirePolicyAcceptance ? (
                <Badge appearance="soft" tone="success">
                  Required to join
                </Badge>
              ) : (
                <Badge appearance="outline" tone="neutral">
                  Not required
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
  const s = useSection(orgId, settings, "courses");
  return (
    <>
      <FormSection
        title="Your organization's courses"
        description="Courses made for your members only. They publish without Datarango review and never appear in the public catalogue."
        cols={1}
        action={
          <Button asChild variant="outline" size="sm">
            <Link href="/courses">Manage courses</Link>
          </Button>
        }
      >
        <p className="text-muted-foreground text-sm">
          Anyone with <Permission name="org.courses.manage" /> can create and publish them.
          Instructors, managers and admins have it by default.
        </p>
      </FormSection>
      <FormSection title="Datarango catalogue" cols={1}>
        <ToggleRow
          title="Assign courses from the Datarango catalogue"
          description="When off, assignments offer only your organization's own courses."
          control={
            <Switch
              aria-label="Assign courses from the Datarango catalogue"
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
