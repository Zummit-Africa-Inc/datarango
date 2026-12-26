"use client";

import { Building2, CreditCard } from "lucide-react";

import { useStaffPermission } from "@datarango/auth";
import { Badge, ProgressBar, PropertyList, subscriptionStatusTone } from "@datarango/ui";

import { InfoCard, Muted, StatStrip, humanize } from "@/components/detail-ui";
import { countryName } from "@/components/org-form";
import { formatDate } from "@/components/people-ui";
import {
  SUBSCRIPTION_STATUS_LABEL,
  formatMoney,
  orgState,
  useOrgBilling,
  type PlatformOrg,
  type PlatformOrgDetail,
  type SubscriptionStatus,
} from "@/hooks/operations";

/** Active, suspended, being deleted, or deleted. */
export const OrgStateBadge = ({ org }: { org: PlatformOrg }) => {
  const state = orgState(org);
  return state === "deleted" ? (
    <Badge tone="neutral">Deleted</Badge>
  ) : state === "deleting" ? (
    <Badge tone="danger">Deletion scheduled</Badge>
  ) : state === "suspended" ? (
    <Badge tone="danger">Suspended</Badge>
  ) : (
    <Badge tone="success">Active</Badge>
  );
};

/** What a person has to follow to a website typed without "https://". */
const websiteHref = (site: string) => (/^https?:\/\//i.test(site) ? site : `https://${site}`);

/** An organization at a glance: its people, its plan and who it is. */
export const OrgOverview = ({
  org,
  pendingInvites,
}: {
  org: PlatformOrg;
  pendingInvites?: number;
}) => {
  const canSeeBilling = useStaffPermission("billing:organization:view");
  const { data: billing } = useOrgBilling(org.id, canSeeBilling);
  const sub = billing?.subscription;
  const p = org.profile;

  return (
    <div className="space-y-6">
      <StatStrip
        stats={[
          { label: "Active members", value: org.memberCount.toLocaleString() },
          ...(pendingInvites !== undefined
            ? [{ label: "Pending invites", value: pendingInvites.toLocaleString() }]
            : []),
          ...(canSeeBilling
            ? [
                { label: "Plan", value: billing ? (sub?.planName ?? "None") : "—" },
                {
                  label: "Seats used",
                  value: sub ? `${sub.consumedSeats} of ${sub.licensedSeats}` : "—",
                },
              ]
            : []),
          { label: "Customer since", value: formatDate(org.createdAt) },
        ]}
      />
      <div className="grid gap-6 lg:grid-cols-2">
        <InfoCard title="Company" icon={Building2}>
          <PropertyList
            items={[
              {
                label: "Website",
                value: p.website && (
                  <a
                    href={websiteHref(p.website)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="truncate hover:underline"
                  >
                    {p.website}
                  </a>
                ),
              },
              { label: "Industry", value: p.industry },
              { label: "Size", value: p.size && `${p.size} people` },
              { label: "Country", value: countryName(p.country) },
              { label: "Address", value: p.address },
              { label: "Phone", value: p.phone },
              { label: "Billing email", value: p.billingEmail },
              { label: "Tax ID", value: p.taxId },
              {
                label: "Datarango courses",
                value: org.allowPlatformCourses ? "Can be assigned" : "Own courses only",
              },
            ]}
          />
          {p.notes && (
            <div className="bg-background-subtle mt-3 rounded-xs p-3 text-sm">
              <p className="text-foreground text-xs font-medium">Staff notes</p>
              <p className="text-muted-foreground mt-1 whitespace-pre-line">{p.notes}</p>
            </div>
          )}
        </InfoCard>
        {canSeeBilling && (
          <InfoCard
            title="Plan"
            icon={CreditCard}
            href={`/billing/${org.id}`}
            openLabel="Open billing"
            className="self-start"
          >
            {sub ? (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-foreground font-medium">{sub.planName}</span>
                  <Badge tone={subscriptionStatusTone(sub.status)}>
                    {SUBSCRIPTION_STATUS_LABEL[sub.status as SubscriptionStatus] ?? sub.status}
                  </Badge>
                  {sub.priceSource === "override" && <Badge tone="primary">Negotiated price</Badge>}
                </div>
                <div>
                  <div className="text-muted-foreground mb-1 flex justify-between text-xs">
                    <span>Seats used</span>
                    <span className="tabular-nums">
                      {sub.consumedSeats} of {sub.licensedSeats}
                    </span>
                  </div>
                  <ProgressBar
                    label="Seats used"
                    value={sub.licensedSeats ? (sub.consumedSeats / sub.licensedSeats) * 100 : 0}
                  />
                </div>
                <PropertyList
                  items={[
                    {
                      label: "Price per seat",
                      value: `${formatMoney(sub.unitAmountMinor, sub.currency)}, ${sub.interval}`,
                    },
                    {
                      label: sub.cancelAtPeriodEnd ? "Ends on" : "Renews on",
                      value: formatDate(sub.currentPeriodEnd),
                    },
                  ]}
                />
              </div>
            ) : (
              <Muted>{billing ? "Not on a plan." : "The plan didn't load."}</Muted>
            )}
          </InfoCard>
        )}
      </div>
    </div>
  );
};

const yesNo = (value: boolean) => (value ? "Yes" : "No");

const Swatch = ({ color }: { color: string }) => (
  <span className="flex items-center gap-2">
    <span
      aria-hidden="true"
      className="border-border size-4 rounded-xs border"
      style={{ backgroundColor: color }}
    />
    <span className="mono-data text-xs">{color}</span>
  </span>
);

type Detail = PlatformOrgDetail;

/** What the organization chose for itself in the console. */
export const OrgSettings = ({ settings }: { settings: NonNullable<Detail["settings"]> }) => (
  <div className="grid gap-6 lg:grid-cols-2">
    <InfoCard title="Branding" description="Shown to members across the console.">
      <PropertyList
        items={[
          {
            label: "Logo",
            value: settings.logoUrl && (
              // eslint-disable-next-line @next/next/no-img-element -- any host the org chose
              <img src={settings.logoUrl} alt="The organization's logo" className="my-2 max-h-10" />
            ),
          },
          {
            label: "Main color",
            value: settings.primaryColor && <Swatch color={settings.primaryColor} />,
          },
          {
            label: "Second color",
            value: settings.secondaryColor && <Swatch color={settings.secondaryColor} />,
          },
        ]}
      />
    </InfoCard>
    <InfoCard title="Joining and notices">
      <PropertyList
        items={[
          {
            label: "Who can be invited",
            value: settings.invitesVerifiedDomainsOnly
              ? "Only addresses on verified domains"
              : "Any address",
          },
          { label: "Invites expire after", value: `${settings.inviteExpiryDays} days` },
          { label: "Invites are emailed", value: yesNo(settings.sendInviteEmails) },
          { label: "Admins told when someone joins", value: yesNo(settings.notifyAdminsOnJoin) },
          { label: "Admins told when someone leaves", value: yesNo(settings.notifyAdminsOnLeave) },
          {
            label: "Members told about role changes",
            value: yesNo(settings.notifyMemberOnRoleChange),
          },
          {
            label: "Last changed",
            value: settings.settingsUpdatedAt && formatDate(settings.settingsUpdatedAt),
          },
        ]}
      />
    </InfoCard>
    <InfoCard title="Member policy" className="lg:col-span-2">
      <PropertyList
        items={[
          { label: "Members must accept it", value: yesNo(settings.requirePolicyAcceptance) },
          {
            label: "Link",
            value: settings.policyUrl && (
              <a
                href={settings.policyUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="truncate hover:underline"
              >
                {settings.policyUrl}
              </a>
            ),
          },
          {
            label: "Last changed",
            value: settings.policyUpdatedAt && formatDate(settings.policyUpdatedAt),
          },
        ]}
      />
      {settings.policyText && (
        <p className="bg-background-subtle text-muted-foreground mt-3 max-h-80 overflow-y-auto rounded-xs p-3 text-sm whitespace-pre-line">
          {settings.policyText}
        </p>
      )}
    </InfoCard>
  </div>
);

/** How members sign in: the org's email domains and its own identity provider. */
export const OrgSignIn = ({ detail }: { detail: Detail }) => (
  <div className="grid gap-6 lg:grid-cols-2">
    <InfoCard title="Email domains">
      {detail.domains?.length ? (
        <ul className="divide-border divide-y text-sm">
          {detail.domains.map((d) => (
            <li key={d.domain} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
              <span className="text-foreground font-medium">{d.domain}</span>
              <span className="flex items-center gap-2">
                <span className="text-muted-foreground text-xs">
                  {d.verifiedAt
                    ? `Verified ${formatDate(d.verifiedAt)}`
                    : `Added ${formatDate(d.createdAt)}`}
                </span>
                <Badge tone={d.verified ? "success" : "warning"}>
                  {d.verified ? "Verified" : "Not verified"}
                </Badge>
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <Muted>No domains added.</Muted>
      )}
    </InfoCard>
    <InfoCard title="Single sign-on">
      {detail.sso ? (
        <PropertyList
          items={[
            {
              label: "Status",
              value: (
                <Badge tone={detail.sso.enabled ? "success" : "neutral"}>
                  {detail.sso.enabled ? "On" : "Off"}
                </Badge>
              ),
            },
            {
              label: "Required",
              value: detail.settings && yesNo(detail.settings.requireSso),
            },
            { label: "Provider", value: <span className="truncate">{detail.sso.authority}</span> },
            { label: "New members become", value: humanize(detail.sso.defaultRole) },
            { label: "Set up", value: formatDate(detail.sso.createdAt) },
            {
              label: "Last changed",
              value: detail.sso.updatedAt && formatDate(detail.sso.updatedAt),
            },
          ]}
        />
      ) : (
        <Muted>Not set up. Members sign in with their Datarango account.</Muted>
      )}
    </InfoCard>
  </div>
);
