"use client";

import { X } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";

import { useStaffPermission } from "@datarango/auth";
import {
  Badge,
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  PageLayout,
  Skeleton,
  Switch,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@datarango/ui";

import { Field } from "@/components/form";
import { Notice, formatDate } from "@/components/people-ui";
import {
  useSecurity,
  useSignOutAllStaff,
  useUpdateSecurity,
  type SecuritySettings,
  type SecurityView,
} from "@/hooks/security";

/**
 * Platform-wide security: how staff sign in and for how long, which
 * addresses can hold a staff account, and whether learners can sign up and
 * with what. Every change needs a reason and is kept below.
 */
export default function SecurityPage() {
  const canView = useStaffPermission("security:platform:view");
  const canManage = useStaffPermission("security:platform:manage");
  const { data, isLoading } = useSecurity(canView);

  return (
    <PageLayout
      title="Security"
      subtitle="Platform-wide sign-in and session rules for staff and learners."
    >
      {!canView ? (
        <Notice
          title="You can't see security settings"
          body="This needs the security:platform:view permission."
        />
      ) : isLoading || !data ? (
        <Skeleton skeleton="table" rows={6} columns={2} />
      ) : (
        <Settings view={data} canManage={canManage} />
      )}
    </PageLayout>
  );
}

const Settings = ({ view, canManage }: { view: SecurityView; canManage: boolean }) => {
  const update = useUpdateSecurity();
  const [draft, setDraft] = useState<SecuritySettings>(view.settings);
  const [domainInput, setDomainInput] = useState("");
  const [reason, setReason] = useState("");
  const [signingOutAll, setSigningOutAll] = useState(false);

  // A save (or another person's) replaces the starting point.
  useEffect(() => setDraft(view.settings), [view.settings]);

  const s = view.settings;
  const dirty =
    draft.staffSessionHours !== s.staffSessionHours ||
    draft.staffEmailDomains.join(",") !== s.staffEmailDomains.join(",") ||
    draft.signupsOpen !== s.signupsOpen ||
    draft.googleSignIn !== s.googleSignIn ||
    draft.gitHubSignIn !== s.gitHubSignIn;
  const set = <K extends keyof SecuritySettings>(key: K, value: SecuritySettings[K]) =>
    setDraft((d) => ({ ...d, [key]: value }));

  const addDomain = () => {
    const d = domainInput.trim().replace(/^@/, "").toLowerCase();
    if (d && !draft.staffEmailDomains.includes(d)) {
      set("staffEmailDomains", [...draft.staffEmailDomains, d].sort());
    }
    setDomainInput("");
  };

  return (
    <div className="space-y-6">
      <Section
        title="Staff access"
        description={
          view.facts.staffSignIn === "trustaige"
            ? "Staff sign in passwordless through Trustaige. Admin access tokens last " +
              `${view.facts.staffAccessTokenMinutes} minutes and are renewed until the session ends.`
            : "This deployment uses development sign-in (email only). Production uses Trustaige."
        }
      >
        <Field
          label={`Session length: ${draft.staffSessionHours} hours`}
          htmlFor="session-hours"
          hint="After this, staff sign in again. Shortening it applies to sessions already open."
        >
          <input
            id="session-hours"
            type="range"
            min={view.limits.minStaffSessionHours}
            max={view.limits.maxStaffSessionHours}
            step={1}
            disabled={!canManage}
            value={draft.staffSessionHours}
            onChange={(e) => set("staffSessionHours", Number(e.target.value))}
            className="accent-primary w-full"
          />
        </Field>
        <Field
          label="Allowed staff email domains"
          htmlFor="domain-input"
          hint={
            draft.staffEmailDomains.length === 0
              ? "Any address can be invited. Add a domain to allow only company addresses."
              : "Only these addresses can be invited, given by an email change, or sign in."
          }
        >
          <div className="space-y-2">
            {draft.staffEmailDomains.length > 0 && (
              <div className="flex flex-wrap gap-1">
                {draft.staffEmailDomains.map((d) => (
                  <Badge key={d} tone="neutral" className="gap-1 font-mono">
                    @{d}
                    {canManage && (
                      <button
                        type="button"
                        aria-label={`Remove ${d}`}
                        onClick={() =>
                          set(
                            "staffEmailDomains",
                            draft.staffEmailDomains.filter((x) => x !== d),
                          )
                        }
                      >
                        <X className="size-3" />
                      </button>
                    )}
                  </Badge>
                ))}
              </div>
            )}
            {canManage && (
              <div className="flex gap-2">
                <Input
                  id="domain-input"
                  placeholder="datarango.com"
                  className="font-mono"
                  value={domainInput}
                  onChange={(e) => setDomainInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      addDomain();
                    }
                  }}
                />
                <Button
                  variant="outline"
                  disabled={
                    !domainInput.trim() || draft.staffEmailDomains.length >= view.limits.maxDomains
                  }
                  onClick={addDomain}
                >
                  Add
                </Button>
              </div>
            )}
          </div>
        </Field>
        <div className="flex flex-wrap items-center justify-between gap-3 sm:col-span-2">
          <p className="text-muted-foreground text-sm">
            {s.staffSessionsRevokedAt
              ? `All staff were last signed out ${new Date(s.staffSessionsRevokedAt).toLocaleString()}.`
              : "All staff have never been signed out at once."}
          </p>
          {canManage && (
            <Button variant="outline" onClick={() => setSigningOutAll(true)}>
              Sign out all staff
            </Button>
          )}
        </div>
      </Section>

      <Section
        title="Learner sign-up and sign-in"
        description={`Learner sessions last ${view.facts.userSessionDays} days between sign-ins. Org SSO is set per organisation and isn't affected here.`}
      >
        <Toggle
          label="New sign-ups"
          hint="Off: nobody can create an account, except someone an organisation has invited."
          checked={draft.signupsOpen}
          disabled={!canManage}
          onChange={(v) => set("signupsOpen", v)}
        />
        <Toggle
          label="Sign in with Google"
          hint={
            view.facts.googleConfigured
              ? "Off hides the button and refuses Google sign-ins, existing accounts included."
              : "Not configured on this deployment, so it's off whatever this says."
          }
          checked={draft.googleSignIn}
          disabled={!canManage}
          onChange={(v) => set("googleSignIn", v)}
        />
        <Toggle
          label="Sign in with GitHub"
          hint={
            view.facts.gitHubConfigured
              ? "Off hides the button and refuses GitHub sign-ins, existing accounts included."
              : "Not configured on this deployment, so it's off whatever this says."
          }
          checked={draft.gitHubSignIn}
          disabled={!canManage}
          onChange={(v) => set("gitHubSignIn", v)}
        />
      </Section>

      {canManage && (
        <div className="border-hairline bg-card flex flex-wrap items-end gap-3 rounded-xs border p-4">
          <div className="min-w-64 flex-1">
            <Field
              label="Reason for the change"
              htmlFor="security-reason"
              hint="Kept in the history."
            >
              <Input
                id="security-reason"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
              />
            </Field>
          </div>
          <Button
            variant="ghost"
            disabled={!dirty}
            onClick={() => {
              setDraft(s);
              setReason("");
            }}
          >
            Discard
          </Button>
          <Button
            disabled={!dirty || reason.trim().length < 3 || update.isPending}
            onClick={() =>
              update.mutate(
                {
                  staffSessionHours: draft.staffSessionHours,
                  staffEmailDomains: draft.staffEmailDomains,
                  signupsOpen: draft.signupsOpen,
                  googleSignIn: draft.googleSignIn,
                  gitHubSignIn: draft.gitHubSignIn,
                  reason: reason.trim(),
                },
                { onSuccess: () => setReason("") },
              )
            }
          >
            Save changes
          </Button>
        </div>
      )}

      {s.updatedAt && (
        <p className="text-muted-foreground text-xs">
          Last changed {formatDate(s.updatedAt)}
          {s.updatedBy && ` by ${s.updatedBy}`}.
        </p>
      )}

      {view.history.length > 0 && (
        <section className="border-hairline bg-card overflow-x-auto rounded-xs border">
          <h2 className="text-ink px-4 pt-4 text-sm font-medium">History</h2>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>When</TableHead>
                <TableHead>Change</TableHead>
                <TableHead className="min-w-64">Reason</TableHead>
                <TableHead>By</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {view.history.map((h) => (
                <TableRow key={h.id}>
                  <TableCell className="text-muted-foreground text-xs whitespace-nowrap">
                    {new Date(h.at).toLocaleString()}
                  </TableCell>
                  <TableCell className="text-sm">{h.summary}</TableCell>
                  <TableCell className="text-sm">{h.reason}</TableCell>
                  <TableCell className="text-muted-foreground text-xs">{h.actor ?? "—"}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </section>
      )}

      {signingOutAll && <SignOutAllDialog onClose={() => setSigningOutAll(false)} />}
    </div>
  );
};

const Section = ({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: ReactNode;
}) => (
  <section className="border-hairline bg-card rounded-xs border p-5">
    <h2 className="text-ink text-sm font-medium">{title}</h2>
    <p className="text-muted-foreground mt-1 mb-4 text-sm">{description}</p>
    <div className="grid gap-5 sm:grid-cols-2">{children}</div>
  </section>
);

const Toggle = ({
  label,
  hint,
  checked,
  disabled,
  onChange,
}: {
  label: string;
  hint: string;
  checked: boolean;
  disabled: boolean;
  onChange: (value: boolean) => void;
}) => (
  <label className="flex items-start justify-between gap-4 text-sm">
    <span>
      {label}
      <span className="text-muted-foreground block text-xs">{hint}</span>
    </span>
    <Switch checked={checked} disabled={disabled} onCheckedChange={onChange} aria-label={label} />
  </label>
);

const SignOutAllDialog = ({ onClose }: { onClose: () => void }) => {
  const signOut = useSignOutAllStaff();
  const [reason, setReason] = useState("");

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Sign out all staff?</DialogTitle>
          <DialogDescription>
            Every admin session ends, yours included, within ten minutes. Everyone signs in again
            with Trustaige. Use this if a device or account may be compromised.
          </DialogDescription>
        </DialogHeader>
        <Field label="Reason" htmlFor="sign-out-reason" hint="Kept in the history.">
          <Input id="sign-out-reason" value={reason} onChange={(e) => setReason(e.target.value)} />
        </Field>
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="destructive"
            disabled={reason.trim().length < 3 || signOut.isPending}
            onClick={() => signOut.mutate({ reason: reason.trim() }, { onSuccess: onClose })}
          >
            Sign everyone out
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
