"use client";

import { Bot } from "lucide-react";
import { useEffect, useState } from "react";

import { useStaffPermission } from "@datarango/auth";
import { Badge, Button, Checkbox, Input, Label, Textarea } from "@datarango/ui";

import {
  useOrgAi,
  useSetOrgAiLimits,
  useSetOrgAiMinors,
  type Allowance,
  type LimitKey,
  type OrgAi,
} from "@/hooks/org-ai";

const fmt = (n: number | null) => (n === null ? "—" : n.toLocaleString("en-US"));

const LIMITS: {
  key: LimitKey;
  label: string;
  field: "limited" | "metered";
  span: keyof Allowance;
}[] = [
  { key: "limited_daily_tokens", label: "Included, per day", field: "limited", span: "daily" },
  {
    key: "limited_monthly_tokens",
    label: "Included, per month",
    field: "limited",
    span: "monthly",
  },
  { key: "metered_daily_tokens", label: "Metered, per day", field: "metered", span: "daily" },
  { key: "metered_monthly_tokens", label: "Metered, per month", field: "metered", span: "monthly" },
];

const today = () => new Date().toISOString().slice(0, 10);

/**
 * An organization's AI: the token allowances in force (and staff overrides of
 * the deployment defaults), and whether it has learners under 18 — which
 * limits it to its own provider key with a signed DPA on record.
 */
export const OrgAiCard = ({ orgId }: { orgId: string }) => {
  const canView = useStaffPermission("ai:organizations:view");
  const canManage = useStaffPermission("ai:organizations:manage");
  const { data } = useOrgAi(orgId, canView);

  if (!canView) return null;
  const org = data?.org;

  return (
    <section className="border-border bg-card rounded-xs border p-5">
      <h2 className="text-foreground mb-2 flex items-center gap-2 text-sm font-medium">
        <Bot className="size-4" /> AI
        {org?.hasByok && <Badge variant="outline">Own key</Badge>}
        {org?.meteredOptIn && <Badge variant="outline">Metered</Badge>}
        {org?.hasMinors && <Badge variant="destructive">Minors</Badge>}
      </h2>
      {org ? (
        <>
          <p className="text-muted-foreground text-xs">
            {fmt(org.tokensToday)} tokens today · {fmt(org.tokensThisMonth)} this month on platform
            keys.
          </p>
          <Limits org={org} canManage={canManage} />
          <Minors org={org} canManage={canManage} />
        </>
      ) : (
        <p className="text-muted-foreground text-sm">Loading…</p>
      )}
    </section>
  );
};

const Limits = ({ org, canManage }: { org: OrgAi; canManage: boolean }) => {
  const save = useSetOrgAiLimits(org.orgId);
  const [values, setValues] = useState<Record<LimitKey, string>>(() => initial(org));
  const [reason, setReason] = useState("");
  useEffect(() => setValues(initial(org)), [org]);

  const parsed = LIMITS.map(({ key }) => {
    const raw = values[key].trim();
    return raw === "" ? null : Number(raw);
  });
  const valid =
    parsed.every((v) => v === null || (Number.isInteger(v) && v >= 0 && v <= 1_000_000_000_000)) &&
    reason.trim().length >= 3;

  return (
    <form
      className="mt-4 space-y-2"
      onSubmit={(e) => {
        e.preventDefault();
        if (!valid) return;
        const [ld, lm, md, mm] = parsed;
        save.mutate(
          {
            limitedDailyTokens: ld ?? null,
            limitedMonthlyTokens: lm ?? null,
            meteredDailyTokens: md ?? null,
            meteredMonthlyTokens: mm ?? null,
            reason: reason.trim(),
          },
          { onSuccess: () => setReason("") },
        );
      }}
    >
      <h3 className="text-foreground text-xs font-medium">Token allowances</h3>
      <div className="grid grid-cols-2 gap-2">
        {LIMITS.map(({ key, label, field, span }) => {
          const defaults = field === "limited" ? org.defaultLimited : org.defaultMetered;
          return (
            <div key={key} className="space-y-1">
              <Label htmlFor={key} className="text-xs">
                {label}
              </Label>
              <Input
                id={key}
                type="number"
                min={0}
                disabled={!canManage}
                placeholder={`Default ${fmt(defaults[span])}`}
                value={values[key]}
                onChange={(e) => setValues((v) => ({ ...v, [key]: e.target.value }))}
              />
              <p className="text-muted-foreground text-xs">In force: {fmt(org[field][span])}</p>
            </div>
          );
        })}
      </div>
      {canManage && (
        <>
          <p className="text-muted-foreground text-xs">Leave a box empty to use the default.</p>
          <Textarea
            rows={2}
            placeholder="Why (kept with the change)"
            aria-label="Reason for the allowance change"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
          <Button type="submit" size="sm" disabled={!valid || save.isPending}>
            Save allowances
          </Button>
        </>
      )}
    </form>
  );
};

const initial = (org: OrgAi) =>
  Object.fromEntries(
    LIMITS.map(({ key }) => [key, org.overrides[key] === null ? "" : String(org.overrides[key])]),
  ) as Record<LimitKey, string>;

const Minors = ({ org, canManage }: { org: OrgAi; canManage: boolean }) => {
  const save = useSetOrgAiMinors(org.orgId);
  const [hasMinors, setHasMinors] = useState(org.hasMinors);
  const [signedAt, setSignedAt] = useState(org.dpaSignedAt ?? "");
  const [reference, setReference] = useState(org.dpaReference ?? "");
  const [reason, setReason] = useState("");
  useEffect(() => {
    setHasMinors(org.hasMinors);
    setSignedAt(org.dpaSignedAt ?? "");
    setReference(org.dpaReference ?? "");
  }, [org]);

  const dpaComplete = signedAt !== "" && reference.trim() !== "";
  const dpaPartial = (signedAt !== "") !== (reference.trim() !== "");
  const valid = !dpaPartial && signedAt <= today() && reason.trim().length >= 3;

  return (
    <form
      className="border-border mt-5 space-y-2 border-t pt-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (!valid) return;
        save.mutate(
          {
            hasMinors,
            dpaSignedAt: signedAt || null,
            dpaReference: reference.trim() || null,
            reason: reason.trim(),
          },
          { onSuccess: () => setReason("") },
        );
      }}
    >
      <h3 className="text-foreground text-xs font-medium">Learners under 18</h3>
      <div className="flex items-center gap-2">
        <Checkbox
          id="has-minors"
          checked={hasMinors}
          disabled={!canManage}
          onCheckedChange={(v) => setHasMinors(v === true)}
        />
        <Label htmlFor="has-minors" className="text-sm">
          This organization has learners under 18
        </Label>
      </div>
      {hasMinors && (
        <p className="text-muted-foreground text-xs">
          AI then works only on the organization&apos;s own provider key, and only once a signed
          data-processing agreement is recorded here.
          {!org.hasByok && " It has no key of its own yet."}
        </p>
      )}
      <div className="grid grid-cols-2 gap-2">
        <div className="space-y-1">
          <Label htmlFor="dpa-date" className="text-xs">
            DPA signed on
          </Label>
          <Input
            id="dpa-date"
            type="date"
            max={today()}
            disabled={!canManage}
            value={signedAt}
            onChange={(e) => setSignedAt(e.target.value)}
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="dpa-ref" className="text-xs">
            DPA reference
          </Label>
          <Input
            id="dpa-ref"
            maxLength={200}
            disabled={!canManage}
            value={reference}
            onChange={(e) => setReference(e.target.value)}
          />
        </div>
      </div>
      {dpaPartial && (
        <p className="text-destructive text-xs">
          A DPA needs both the signing date and a reference.
        </p>
      )}
      {hasMinors && !dpaComplete && !dpaPartial && (
        <p className="text-muted-foreground text-xs">No DPA on record: AI stays off for them.</p>
      )}
      {canManage && (
        <>
          <Textarea
            rows={2}
            placeholder="Why (kept with the change)"
            aria-label="Reason for the minors change"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
          <Button type="submit" size="sm" disabled={!valid || save.isPending}>
            Save
          </Button>
        </>
      )}
    </form>
  );
};
