"use client";

import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { useStaffPermission } from "@datarango/auth";
import {
  Button,
  Input,
  OrgNameHint,
  PageLayout,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Switch,
  normalizeOrgName,
  orgNameOk,
  toast,
} from "@datarango/ui";

import { Field, FormActions, FormSection } from "@/components/form";
import { OrgProfileFields } from "@/components/org-form";
import { Notice } from "@/components/people-ui";
import { OVERRIDE_REASON_MIN, PriceComparison } from "@/components/price-comparison";
import {
  EMPTY_PROFILE,
  formatMoney,
  useBillingPlans,
  useCreateOrg,
  useOrgNameCheck,
  useSubscribeOrg,
  type OrgProfile,
} from "@/hooks/operations";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Sets up an organisation for an existing user, who becomes its owner, and,
 * for staff who can also bill, starts its subscription in the same step.
 * Staff can't create user accounts, so the owner must have signed up.
 */
export default function NewOrganizationPage() {
  const canCreate = useStaffPermission("orgs:organizations:create");
  const canBill = useStaffPermission("billing:organization:manage");

  return (
    <PageLayout title="New organisation" subtitle="Set up an organisation for an existing user.">
      <Link
        href="/organizations"
        className="text-muted-foreground hover:text-foreground mb-4 inline-flex items-center gap-1 text-sm"
      >
        <ArrowLeft className="size-4" /> All organisations
      </Link>
      {canCreate ? (
        <NewOrgForm canBill={canBill} />
      ) : (
        <Notice
          title="You can't create organisations"
          body="This needs the orgs:organizations:create permission."
        />
      )}
    </PageLayout>
  );
}

const NewOrgForm = ({ canBill }: { canBill: boolean }) => {
  const router = useRouter();
  const create = useCreateOrg();
  const subscribe = useSubscribeOrg({ silent: true });
  const { data: planData } = useBillingPlans(canBill);
  const canNegotiate = useStaffPermission("billing:pricing:override");

  const [name, setName] = useState("");
  const [ownerEmail, setOwnerEmail] = useState("");
  const [profile, setProfile] = useState<OrgProfile>(EMPTY_PROFILE);
  const [allowPlatformCourses, setAllowPlatformCourses] = useState(true);

  const [billNow, setBillNow] = useState(canBill);
  const [planCode, setPlanCode] = useState("");
  const [seats, setSeats] = useState("10");

  const [negotiated, setNegotiated] = useState(false);
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  const [endsAt, setEndsAt] = useState("");

  const plans = (planData?.plans ?? []).filter((p) => p.audience === "business");
  const plan = plans.find((p) => p.code === planCode);
  // Teams is billed for the people enrolled. A new organization has only its
  // owner, so it starts at the plan's minimum of 2.
  const byMember = plan?.tier === "teams";
  const seatCount = byMember ? 2 : Number.parseInt(seats, 10);
  const billing = canBill && billNow;
  // Only a plan sold by the seat has a per-seat price to negotiate.
  const negotiating = billing && canNegotiate && negotiated && plan?.kind === "perSeat";
  const negotiatedMinor = Math.round(Number.parseFloat(amount) * 100);
  const unitMinor = negotiating ? negotiatedMinor : (plan?.unitAmountMinor ?? 0);

  const nameStatus = useOrgNameCheck(name);
  const valid =
    orgNameOk(nameStatus) &&
    EMAIL.test(ownerEmail.trim()) &&
    (!billing || (!!plan && seatCount > 0)) &&
    (!negotiating || (negotiatedMinor > 0 && reason.trim().length >= OVERRIDE_REASON_MIN));
  const busy = create.isPending || subscribe.isPending;

  const submit = async () => {
    const org = await create.mutateAsync({
      name: normalizeOrgName(name),
      ownerEmail: ownerEmail.trim(),
      profile,
      allowPlatformCourses,
    });

    if (!billing || !plan) {
      toast.success(`${org.name} created`);
      router.push(`/organizations/${org.id}`);
      return;
    }

    try {
      await subscribe.mutateAsync({
        orgId: org.id,
        planCode: plan.code,
        seats: seatCount,
        ...(negotiating && {
          overrideUnitAmountMinor: negotiatedMinor,
          overrideReason: reason.trim(),
          overrideEndsAt: endsAt || null,
        }),
      });
      toast.success(`${org.name} created and subscribed to ${plan.name}`);
      router.push(`/organizations/${org.id}`);
    } catch {
      // The org exists; only the subscription failed (its error was shown).
      // Billing is where it can be retried.
      toast.info(`${org.name} was created. Start its subscription from Billing.`);
      router.push(`/billing/${org.id}`);
    }
  };

  return (
    <form
      className="space-y-6"
      onSubmit={(e) => {
        e.preventDefault();
        void submit().catch(() => undefined);
      }}
    >
      <FormSection title="Organization and owner">
        <Field
          label="Organization name"
          htmlFor="org-name"
          hint={<OrgNameHint name={name} status={nameStatus} />}
        >
          <Input
            id="org-name"
            value={name}
            aria-invalid={nameStatus.state === "taken" || nameStatus.state === "invalid"}
            onChange={(e) => setName(e.target.value)}
          />
        </Field>
        <Field
          label="Owner's email"
          htmlFor="org-owner"
          hint="Must be an existing Datarango account. Staff can't create user accounts, so ask them to sign up first."
        >
          <Input
            id="org-owner"
            type="email"
            autoComplete="off"
            value={ownerEmail}
            onChange={(e) => setOwnerEmail(e.target.value)}
          />
        </Field>
      </FormSection>

      <OrgProfileFields
        profile={profile}
        onChange={setProfile}
        allowPlatformCourses={allowPlatformCourses}
        onAllowPlatformCourses={setAllowPlatformCourses}
      />

      {canBill ? (
        <FormSection
          title="Subscription"
          description={
            billNow
              ? "Started as soon as the organisation is created."
              : "No subscription yet. It can be started later from Billing."
          }
          cols={3}
          action={
            <Switch
              aria-label="Start a subscription now"
              checked={billNow}
              onCheckedChange={setBillNow}
            />
          }
        >
          {billNow && (
            <>
              <Field label="Plan" htmlFor="org-plan">
                <Select value={planCode} onValueChange={setPlanCode}>
                  <SelectTrigger id="org-plan" className="w-full">
                    <SelectValue placeholder="Choose a plan" />
                  </SelectTrigger>
                  <SelectContent>
                    {plans.map((p) => (
                      <SelectItem key={p.code} value={p.code}>
                        {p.name} · {formatMoney(p.unitAmountMinor, p.currency)}/{p.interval}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              {byMember ? (
                <Field label="Seats">
                  <p className="text-muted-foreground flex min-h-9 items-center text-sm">
                    Billed for the people enrolled, at least 2. More are charged as they join.
                  </p>
                </Field>
              ) : (
                <Field label="Seats" htmlFor="org-seats">
                  <Input
                    id="org-seats"
                    inputMode="numeric"
                    value={seats}
                    onChange={(e) => setSeats(e.target.value.replace(/\D/g, ""))}
                  />
                </Field>
              )}
              <Field label="Estimated charge">
                <p className="text-foreground flex h-9 items-center text-sm">
                  {plan && seatCount > 0 && unitMinor > 0
                    ? `${formatMoney(unitMinor * seatCount, plan.currency)} / ${plan.interval}`
                    : plan && seatCount > 0
                      ? "Priced when the subscription starts"
                      : "Choose a plan and seats"}
                </p>
              </Field>
            </>
          )}
        </FormSection>
      ) : (
        <FormSection
          title="Subscription"
          description="Starting a subscription needs billing:organization:manage. Billing staff can start it from Billing once the organisation exists."
        />
      )}

      {billing && canNegotiate && plan?.kind === "perSeat" && (
        <FormSection
          title="Negotiated price"
          description={
            negotiated
              ? "A per-seat price for this organisation, instead of the standard one. The reason goes into the billing history."
              : "Off: the plan's standard price is charged."
          }
          cols={3}
          action={
            <Switch
              aria-label="Use a negotiated price"
              checked={negotiated}
              onCheckedChange={setNegotiated}
            />
          }
        >
          {negotiated && (
            <>
              <Field label={`Price per seat (${plan.currency})`} htmlFor="org-price">
                <Input
                  id="org-price"
                  inputMode="decimal"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, ""))}
                />
              </Field>
              <Field label="Ends on (optional)" htmlFor="org-price-ends">
                <Input
                  id="org-price-ends"
                  type="date"
                  value={endsAt}
                  onChange={(e) => setEndsAt(e.target.value)}
                />
              </Field>
              <Field
                label="Reason"
                htmlFor="org-price-reason"
                hint={`At least ${OVERRIDE_REASON_MIN} characters.`}
              >
                <Input
                  id="org-price-reason"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                />
              </Field>
              {/* Without a flat standard price (seat bands) there is nothing to compare with. */}
              {negotiatedMinor > 0 && seatCount > 0 && plan.unitAmountMinor > 0 && (
                <div className="md:col-span-2 xl:col-span-3">
                  <PriceComparison
                    currency={plan.currency}
                    interval={plan.interval}
                    negotiatedMinor={negotiatedMinor}
                    seats={seatCount}
                    standardMinor={plan.unitAmountMinor}
                  />
                </div>
              )}
            </>
          )}
        </FormSection>
      )}

      <FormActions>
        <Button asChild variant="ghost">
          <Link href="/organizations">Cancel</Link>
        </Button>
        <Button type="submit" disabled={!valid || busy}>
          {busy ? "Creating…" : billing ? "Create and subscribe" : "Create organisation"}
        </Button>
      </FormActions>
    </form>
  );
};
