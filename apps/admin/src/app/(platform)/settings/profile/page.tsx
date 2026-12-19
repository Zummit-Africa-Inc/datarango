"use client";

import { useEffect, useState } from "react";

import { useSessionStore } from "@datarango/auth";
import { ImageField } from "@datarango/media";
import { Badge, Button, Input, Skeleton } from "@datarango/ui";

import { Field } from "@/components/form";
import { TimeZoneOptions } from "@/components/staff-details";
import {
  localTime,
  moduleTitle,
  usePermissionCatalog,
  useStaffMe,
  useUpdateMe,
  type StaffMe,
} from "@/hooks/people";

/**
 * Your name, phone and time zone are yours to change. Email, title and
 * department are kept by staff managers; only a Super admin changes an email.
 */
export default function ProfileSettingsPage() {
  const { data, isLoading } = useStaffMe();
  if (isLoading || !data) return <Skeleton skeleton="table" rows={5} columns={2} />;
  return <Profile me={data} />;
}

const Profile = ({ me }: { me: StaffMe }) => {
  const save = useUpdateMe();
  const a = me.account;
  const [displayName, setDisplayName] = useState(a.displayName);
  const [phone, setPhone] = useState(a.phone ?? "");
  const [timeZone, setTimeZone] = useState(a.timeZone ?? "");

  useEffect(() => {
    setDisplayName(a.displayName);
    setPhone(a.phone ?? "");
    setTimeZone(a.timeZone ?? "");
  }, [a.displayName, a.phone, a.timeZone]);

  const dirty =
    displayName.trim() !== a.displayName ||
    phone.trim() !== (a.phone ?? "") ||
    timeZone.trim() !== (a.timeZone ?? "");
  const browserZone = Intl.DateTimeFormat().resolvedOptions().timeZone;

  // The photo saves on its own, as soon as it's chosen, with the saved details.
  const savePhoto = (url: string | null) =>
    save.mutate(
      { displayName: a.displayName, phone: a.phone, timeZone: a.timeZone, avatarUrl: url ?? "" },
      {
        onSuccess: (saved) =>
          useSessionStore.setState((s) => ({
            user: s.user ? { ...s.user, avatarUrl: saved.account.avatarUrl ?? undefined } : s.user,
          })),
      },
    );

  return (
    <div className="space-y-6">
      <section className="border-border bg-card rounded-xs border p-5">
        <h2 className="text-foreground text-sm font-medium">About you</h2>
        <p className="text-muted-foreground mt-1 mb-4 text-sm">
          Colleagues see these on the Staff page.
        </p>
        <div className="mb-5">
          <ImageField
            label="Your photo"
            shape="round"
            folder="Profile photos"
            value={a.avatarUrl}
            disabled={save.isPending}
            onChange={savePhoto}
          />
        </div>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Name" htmlFor="me-name">
            <Input
              id="me-name"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
            />
          </Field>
          <Field
            label="Email"
            htmlFor="me-email"
            hint={
              me.canChangeOwnEmail
                ? "As a Super admin you change emails from the Staff page, your own included."
                : "Only a Super admin can change your email. Ask one if it needs to change."
            }
          >
            <Input id="me-email" value={a.email} disabled readOnly />
          </Field>
          <Field label="Work phone" htmlFor="me-phone">
            <Input
              id="me-phone"
              type="tel"
              value={phone}
              placeholder="+234 800 000 0000"
              onChange={(e) => setPhone(e.target.value)}
            />
          </Field>
          <Field
            label="Time zone"
            htmlFor="me-tz"
            hint={
              timeZone && localTime(timeZone)
                ? `It's ${localTime(timeZone)} there now.`
                : `Your browser says ${browserZone}.`
            }
          >
            <div className="flex gap-2">
              <Input
                id="me-tz"
                list="me-tz-options"
                value={timeZone}
                placeholder={browserZone}
                onChange={(e) => setTimeZone(e.target.value)}
              />
              {timeZone !== browserZone && (
                <Button variant="outline" onClick={() => setTimeZone(browserZone)}>
                  Use mine
                </Button>
              )}
            </div>
            <TimeZoneOptions id="me-tz-options" />
          </Field>
          <Field label="Job title" htmlFor="me-title" hint="Set by staff managers.">
            <Input id="me-title" value={a.jobTitle ?? "—"} disabled readOnly />
          </Field>
          <Field label="Department" htmlFor="me-department" hint="Set by staff managers.">
            <Input id="me-department" value={a.department ?? "—"} disabled readOnly />
          </Field>
        </div>
        <div className="mt-5 flex justify-end gap-2">
          <Button
            variant="ghost"
            disabled={!dirty}
            onClick={() => {
              setDisplayName(a.displayName);
              setPhone(a.phone ?? "");
              setTimeZone(a.timeZone ?? "");
            }}
          >
            Discard
          </Button>
          <Button
            disabled={!dirty || !displayName.trim() || save.isPending}
            onClick={() =>
              save.mutate({
                displayName: displayName.trim(),
                phone: phone.trim() || null,
                timeZone: timeZone.trim() || null,
              })
            }
          >
            Save
          </Button>
        </div>
      </section>

      <Access me={me} />
    </div>
  );
};

/** What you can do, grouped as the role editor groups it. Read-only: roles are given by others. */
const Access = ({ me }: { me: StaffMe }) => {
  const { data: catalog } = usePermissionCatalog();
  const held = new Set(me.permissions);
  const groups = new Map<string, string[]>();
  for (const p of catalog?.permissions ?? []) {
    if (!held.has(p.key)) continue;
    groups.set(p.module, [...(groups.get(p.module) ?? []), p.label]);
  }

  return (
    <section className="border-border bg-card rounded-xs border p-5">
      <h2 className="text-foreground text-sm font-medium">Your access</h2>
      <p className="text-muted-foreground mt-1 mb-4 text-sm">
        Roles are given by staff managers. Nobody changes their own.
      </p>
      <div className="mb-4 flex flex-wrap gap-1">
        {me.account.roles.length ? (
          me.account.roles.map((r) => (
            <Badge key={r.id} tone="primary">
              {r.name}
            </Badge>
          ))
        ) : (
          <span className="text-muted-foreground text-sm">No roles yet.</span>
        )}
      </div>
      {groups.size > 0 && (
        <dl className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {[...groups].map(([module, labels]) => (
            <div key={module}>
              <dt className="text-foreground text-xs font-medium uppercase">
                {moduleTitle(module)}
              </dt>
              <dd>
                <ul className="text-muted-foreground mt-1 space-y-0.5 text-sm">
                  {labels.map((l) => (
                    <li key={l}>{l}</li>
                  ))}
                </ul>
              </dd>
            </div>
          ))}
        </dl>
      )}
    </section>
  );
};
