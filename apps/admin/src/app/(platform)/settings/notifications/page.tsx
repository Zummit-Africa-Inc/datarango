"use client";

import { Mail } from "lucide-react";

import { Skeleton } from "@datarango/ui";

import { useStaffMe } from "@/hooks/people";

/** Every email staff get about their own account. All security emails, so none can be switched off. */
const EMAILS = [
  {
    title: "Your email changed",
    when: "A Super admin changes the email on your account. Sent to both the old and the new address.",
  },
  {
    title: "Your roles changed",
    when: "Someone gives you a role or takes one away. Lists the roles you now hold.",
  },
  {
    title: "Your access was switched off, or back on",
    when: "Your staff account is deactivated or reactivated.",
  },
];

export default function NotificationSettingsPage() {
  const { data: me, isLoading } = useStaffMe();
  if (isLoading || !me) return <Skeleton skeleton="table" rows={3} columns={1} />;

  return (
    <section className="border-border bg-card rounded-xs border p-5">
      <h2 className="text-foreground text-sm font-medium">Emails about your account</h2>
      <p className="text-muted-foreground mt-1 text-sm">
        Sent to <span className="text-foreground">{me.account.email}</span>. They tell you when
        someone changes who you are or what you can do here, so they can&apos;t be switched off.
      </p>
      <ul className="divide-border mt-4 divide-y">
        {EMAILS.map((e) => (
          <li key={e.title} className="flex gap-3 py-3">
            <Mail className="text-muted-foreground mt-0.5 size-4 shrink-0" />
            <div>
              <p className="text-foreground text-sm">{e.title}</p>
              <p className="text-muted-foreground text-sm">{e.when}</p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
