"use client";

import { Building2, CheckCircle2, MailWarning } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";

import { useApi } from "@datarango/api";
import { createAuthClient, useUser } from "@datarango/auth";
import { Button, Checkbox, Loader } from "@datarango/ui";

const auth = createAuthClient();

/** What the accept page shows before joining (mirrors accounts' InvitePreview). */
interface InvitePreview {
  orgName: string;
  logoUrl: string | null;
  primaryColor: string | null;
  secondaryColor: string | null;
  role: string;
  email: string;
  emailMatches: boolean;
  redeemable: boolean;
  expiresAt: string;
  invitedBy: string | null;
  policyText: string | null;
  policyUrl: string | null;
  policyRequired: boolean;
}

interface AcceptedInvite {
  orgId: string;
  orgName: string;
  role: string;
}

/**
 * Accepting an organization invitation. Signed-in only (the proxy sends
 * guests to sign-in and back). The invitation is for one email address, so a
 * person signed in with another address is told to switch accounts.
 */
export default function InvitePage() {
  const { token } = useParams<{ token: string }>();
  const user = useUser();
  const [agreed, setAgreed] = useState(false);
  const [joined, setJoined] = useState<AcceptedInvite | null>(null);

  const preview = useApi.query<InvitePreview>(["invite-preview", token], `/invites/${token}`, {
    orgScoped: false,
    enabled: !!token,
  });
  const accept = useApi.mutation<{ acceptPolicy: boolean }, AcceptedInvite>(
    (v) => `/invites/${token}/accept${v.acceptPolicy ? "?acceptPolicy=true" : ""}`,
    { toast: { error: false } },
  );

  if (preview.isLoading) return <Loader />;

  if (joined) {
    return (
      <Panel icon={<CheckCircle2 className="text-success size-8" strokeWidth={1.5} />}>
        <h1 className="font-heading text-foreground text-2xl">
          You&apos;ve joined {joined.orgName}
        </h1>
        <p className="text-foreground-muted mt-2 text-sm">
          You&apos;re {/^[aeiou]/i.test(joined.role) ? "an" : "a"} {joined.role.toLowerCase()}.
          Courses they assign you will show on your dashboard.
        </p>
        <Button className="mt-6 w-full" onClick={() => window.location.assign("/dashboard")}>
          Go to your dashboard
        </Button>
      </Panel>
    );
  }

  const invite = preview.data;
  if (preview.error || !invite || !invite.redeemable) {
    return (
      <Panel icon={<MailWarning className="text-foreground-muted size-8" strokeWidth={1.5} />}>
        <h1 className="font-heading text-foreground text-2xl">
          This invitation can&apos;t be used
        </h1>
        <p className="text-foreground-muted mt-2 text-sm">
          {invite && !invite.redeemable
            ? `It has expired or been used. Ask ${invite.invitedBy ?? "whoever invited you"} to send a new one.`
            : "The link is wrong, expired or was revoked. Ask for a new invitation."}
        </p>
        <Button asChild variant="outline" className="mt-6 w-full">
          <Link href="/dashboard">Go to your dashboard</Link>
        </Button>
      </Panel>
    );
  }

  const hasPolicy = !!invite.policyText || !!invite.policyUrl;
  const canJoin = invite.emailMatches && (!invite.policyRequired || agreed);
  const failure = accept.error?.message;

  return (
    <Panel icon={<OrgMark invite={invite} />}>
      <p className="text-foreground-muted text-sm">
        {invite.invitedBy ? `${invite.invitedBy} invited you to join` : "You're invited to join"}
      </p>
      <h1 className="font-heading text-foreground mt-1 text-2xl">{invite.orgName}</h1>
      <p className="text-foreground-muted mt-2 text-sm">
        As {/^[aeiou]/i.test(invite.role) ? "an" : "a"} {invite.role.toLowerCase()}. The invitation
        is for <span className="text-foreground">{invite.email}</span> and works until{" "}
        {new Date(invite.expiresAt).toLocaleDateString(undefined, { dateStyle: "medium" })}.
      </p>

      {!invite.emailMatches ? (
        <div className="border-border bg-muted/40 mt-6 rounded-md border p-4 text-left text-sm">
          <p className="text-foreground font-medium">Signed in with a different email</p>
          <p className="text-foreground-muted mt-1">
            You&apos;re signed in as {user?.email}. Sign in with the invited address to accept.
          </p>
          <Button variant="outline" className="mt-3" onClick={() => auth.signOut()}>
            Sign out and switch
          </Button>
        </div>
      ) : (
        <>
          {hasPolicy && (
            <div className="border-border mt-6 rounded-md border text-left">
              <p className="border-border text-foreground border-b px-4 py-2 text-sm font-medium">
                {invite.orgName}&apos;s policy
              </p>
              {invite.policyText && (
                <div className="text-foreground-muted max-h-56 overflow-y-auto px-4 py-3 text-sm whitespace-pre-wrap">
                  {invite.policyText}
                </div>
              )}
              {invite.policyUrl && (
                <a
                  href={invite.policyUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="text-primary block px-4 py-2 text-sm underline underline-offset-2"
                >
                  Read the full policy
                </a>
              )}
              {invite.policyRequired && (
                <label className="border-border flex items-start gap-2.5 border-t px-4 py-3 text-sm">
                  <Checkbox
                    className="mt-0.5"
                    checked={agreed}
                    onCheckedChange={(v) => setAgreed(v === true)}
                  />
                  <span className="text-foreground">I&apos;ve read and accept this policy</span>
                </label>
              )}
            </div>
          )}

          {failure && <p className="text-danger mt-4 text-sm">{failure}</p>}

          <Button
            className="mt-6 w-full"
            disabled={!canJoin || accept.isPending}
            onClick={() =>
              accept.mutate(
                { acceptPolicy: invite.policyRequired && agreed },
                { onSuccess: setJoined },
              )
            }
          >
            {accept.isPending ? "Joining…" : `Join ${invite.orgName}`}
          </Button>
        </>
      )}
    </Panel>
  );
}

const Panel = ({ icon, children }: { icon: React.ReactNode; children: React.ReactNode }) => (
  <div className="mx-auto w-full max-w-md text-center">
    <div className="mb-4 flex justify-center">{icon}</div>
    {children}
  </div>
);

const OrgMark = ({ invite }: { invite: InvitePreview }) =>
  invite.logoUrl ? (
    // eslint-disable-next-line @next/next/no-img-element -- the org's own logo, any https host
    <img
      src={invite.logoUrl}
      alt=""
      className="border-border size-14 rounded-md border object-contain"
    />
  ) : (
    <span
      className="bg-muted text-foreground grid size-14 place-items-center rounded-md"
      style={
        invite.primaryColor ? { backgroundColor: invite.primaryColor, color: "#fff" } : undefined
      }
    >
      {invite.orgName ? (
        <span className="font-heading text-xl font-semibold">
          {invite.orgName.charAt(0).toUpperCase()}
        </span>
      ) : (
        <Building2 className="size-6" />
      )}
    </span>
  );
