"use client";

import { Building2, CheckCircle2, MailWarning } from "lucide-react";
import React, { useState, type ReactNode } from "react";

import { Button } from "../ui/button";
import { Checkbox } from "../ui/checkbox";
import { Loader } from "./loader";

/** What the accept page shows before joining (mirrors accounts' InvitePreview). */
export interface InvitePreview {
  orgName: string;
  logoUrl: string | null;
  primaryColor: string | null;
  secondaryColor: string | null;
  role: string;
  /** Masked unless the invitee is signed in with this address. */
  email: string;
  emailMatches: boolean;
  redeemable: boolean;
  expiresAt: string;
  invitedBy: string | null;
  policyText: string | null;
  policyUrl: string | null;
  policyRequired: boolean;
  /** Where this invitation is accepted: the console for staff roles, the web app for learners. */
  acceptUrl: string;
  signedIn: boolean;
}

export interface AcceptedInvite {
  orgId: string;
  orgName: string;
  role: string;
}

export interface InviteAcceptProps {
  preview: InvitePreview | undefined;
  loading: boolean;
  /** The link is unknown, revoked or the org is gone. */
  invalid: boolean;
  joined: AcceptedInvite | null;
  accepting: boolean;
  acceptError?: string;
  onAccept: (acceptPolicy: boolean) => void;
  /** The address the person is signed in with, for the wrong-account message. */
  signedInEmail?: string | null;
  onSwitchAccount: () => void;
  signInHref: string;
  signUpHref: string;
  /** Where "Go to…" leads when the link can't be used. */
  homeHref: string;
  homeLabel: string;
  /** What happens after joining. */
  done: { label: string; description: string; onClick: () => void };
}

const article = (role: string) => (/^[aeiou]/i.test(role) ? "an" : "a");

/**
 * Accepting an organization invitation, in whichever app the role works in.
 * A guest sees what they're invited to and signs in (or signs up) to accept;
 * someone signed in with another address is asked to switch accounts.
 */
export const InviteAccept = ({
  preview: invite,
  loading,
  invalid,
  joined,
  accepting,
  acceptError,
  onAccept,
  signedInEmail,
  onSwitchAccount,
  signInHref,
  signUpHref,
  homeHref,
  homeLabel,
  done,
}: InviteAcceptProps) => {
  const [agreed, setAgreed] = useState(false);

  if (loading) return <Loader />;

  if (joined) {
    return (
      <Panel icon={<CheckCircle2 className="text-success size-8" strokeWidth={1.5} />}>
        <h1 className="font-heading text-foreground text-2xl">
          You&apos;ve joined {joined.orgName}
        </h1>
        <p className="text-foreground-muted mt-2 text-sm">
          You&apos;re {article(joined.role)} {joined.role.toLowerCase()}. {done.description}
        </p>
        <Button className="mt-6 w-full" onClick={done.onClick}>
          {done.label}
        </Button>
      </Panel>
    );
  }

  if (invalid || !invite || !invite.redeemable) {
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
          <a href={homeHref}>{homeLabel}</a>
        </Button>
      </Panel>
    );
  }

  const hasPolicy = !!invite.policyText || !!invite.policyUrl;
  const canJoin = invite.emailMatches && (!invite.policyRequired || agreed);

  return (
    <Panel icon={<OrgMark invite={invite} />}>
      <p className="text-foreground-muted text-sm">
        {invite.invitedBy ? `${invite.invitedBy} invited you to join` : "You're invited to join"}
      </p>
      <h1 className="font-heading text-foreground mt-1 text-2xl">{invite.orgName}</h1>
      <p className="text-foreground-muted mt-2 text-sm">
        As {article(invite.role)} {invite.role.toLowerCase()}. The invitation is for{" "}
        <span className="text-foreground">{invite.email}</span> and works until{" "}
        {new Date(invite.expiresAt).toLocaleDateString(undefined, { dateStyle: "medium" })}.
      </p>

      {!invite.signedIn ? (
        <>
          <Button asChild className="mt-6 w-full">
            <a href={signInHref}>Sign in to accept</a>
          </Button>
          <p className="text-foreground-muted mt-4 text-sm">
            New to Datarango?{" "}
            <a className="text-foreground font-medium hover:underline" href={signUpHref}>
              Create an account
            </a>{" "}
            with the invited address.
          </p>
        </>
      ) : !invite.emailMatches ? (
        <div className="border-border bg-muted/40 mt-6 rounded-md border p-4 text-left text-sm">
          <p className="text-foreground font-medium">Signed in with a different email</p>
          <p className="text-foreground-muted mt-1">
            You&apos;re signed in as {signedInEmail ?? "another account"}. Sign in with the invited
            address to accept.
          </p>
          <Button variant="outline" className="mt-3" onClick={onSwitchAccount}>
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

          {acceptError && <p className="text-danger mt-4 text-sm">{acceptError}</p>}

          <Button
            className="mt-6 w-full"
            disabled={!canJoin || accepting}
            onClick={() => onAccept(invite.policyRequired && agreed)}
          >
            {accepting ? "Joining…" : `Join ${invite.orgName}`}
          </Button>
        </>
      )}
    </Panel>
  );
};

const Panel = ({ icon, children }: { icon: ReactNode; children: ReactNode }) => (
  <div className="mx-auto w-full max-w-md text-center">
    <div className="mb-4 flex justify-center">{icon}</div>
    {children}
  </div>
);

const OrgMark = ({ invite }: { invite: InvitePreview }) =>
  invite.logoUrl ? (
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
