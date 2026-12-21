"use client";

import { TUNNEL_HEADERS } from "../../lib/tunnel";

import { ArrowLeft, Building2, CheckCircle2, MailCheck, MailWarning } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import React, { useCallback, useEffect, useRef, useState, type ReactNode } from "react";

import { Button } from "../ui/button";
import { Checkbox } from "../ui/checkbox";
import { Input } from "../ui/input";
import { Label } from "../ui/label";
import { Loader } from "./loader";
import { OtpInput } from "./otp-input";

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

/** Set from the URL after the sign-in round trip that follows joining by code. */
export interface InviteWelcome {
  orgId: string;
  offerPassword: boolean;
}

export interface InviteAcceptProps {
  token: string;
  /** The gateway, for the cookie-based code and MFA calls. */
  apiUrl: string;
  preview: InvitePreview | undefined;
  loading: boolean;
  /** The link is unknown, revoked or the org is gone. */
  invalid: boolean;
  signedIn: boolean;
  signedInEmail?: string | null;
  onSwitchAccount: () => void;
  /** Password sign-in, for people who'd rather not use a code. */
  signInHref: string;
  /** Joins as the signed-in user (bearer API). */
  joinSignedIn: (acceptPolicy: boolean) => Promise<AcceptedInvite>;
  /** Sets a first password for the signed-in user (bearer API). */
  setPassword: (password: string) => Promise<void>;
  /** Starts this app's sign-in, which picks up the session the code created, then returns to the path. */
  finishSignIn: (returnPath: string) => void;
  /** After the sign-in round trip: show the welcome for this org. */
  welcome: InviteWelcome | null;
  /** After an MFA round trip: join straight away, with this policy answer. */
  autoAccept: { acceptPolicy: boolean } | null;
  homeHref: string;
  /** The public site, where the terms and privacy policy live; leave out in the web app (same origin). */
  legalBaseUrl?: string;
  homeLabel: string;
  /** What happens after joining. */
  done: { label: string; description: string; onClick: (joined: AcceptedInvite) => void };
}

type Step = "details" | "code" | "name" | "mfa" | "done";

interface CodeSent {
  sentTo: string;
  expiresInSeconds: number;
  resendInSeconds: number;
}

type T = ReturnType<typeof useTranslations<"invite">>;

/** A role's name in the reader's language; an unknown role shows as sent. */
const roleLabel = (t: T, role: string) => {
  const key = `roles.${role.toLowerCase()}` as Parameters<T>[0];
  return t.has(key) ? t(key) : role.charAt(0).toUpperCase() + role.slice(1).toLowerCase();
};

const problemTitle = async (t: T, res: Response | null, fallback: string) => {
  if (!res) return t("errors.unreachable");
  const body = await res.json().catch(() => null);
  return (body?.title as string | undefined) ?? fallback;
};

/**
 * Accepting an organization invitation, in whichever app the role works in.
 *
 * One path for everyone: the invitation, then a code emailed to the invited
 * address, then (for someone new) their name. The code proves the inbox, so
 * it creates the account or signs in to the existing one; MFA still applies.
 * People already signed in as the invitee just join.
 */
export const InviteAccept = (props: InviteAcceptProps) => {
  const { preview: invite, loading, invalid, signedIn, welcome, autoAccept } = props;
  const t = useTranslations("invite");
  const format = useFormatter();
  const [step, setStep] = useState<Step>("details");
  const [agreed, setAgreed] = useState(false);
  const [sent, setSent] = useState<CodeSent | null>(null);
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [challenge, setChallenge] = useState<string | null>(null);
  const [useRecovery, setUseRecovery] = useState(false);
  const [joined, setJoined] = useState<AcceptedInvite | null>(null);
  const [offerPassword, setOfferPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(0);
  const autoStarted = useRef(false);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  // Back from the sign-in round trip: welcome them.
  useEffect(() => {
    if (welcome && invite && signedIn && !joined) {
      setJoined({ orgId: welcome.orgId, orgName: invite.orgName, role: invite.role });
      setOfferPassword(welcome.offerPassword);
      setStep("done");
    }
  }, [welcome, invite, signedIn, joined]);

  const joinAsSignedIn = useCallback(
    async (acceptPolicy: boolean) => {
      setError(null);
      setBusy(true);
      try {
        setJoined(await props.joinSignedIn(acceptPolicy));
        setStep("done");
      } catch (e) {
        setError(e instanceof Error ? e.message : t("errors.join"));
      } finally {
        setBusy(false);
      }
    },
    [props, t],
  );

  // Back from an MFA round trip: finish joining without another click.
  useEffect(() => {
    if (
      autoAccept &&
      signedIn &&
      invite?.redeemable &&
      invite.emailMatches &&
      !autoStarted.current
    ) {
      autoStarted.current = true;
      void joinAsSignedIn(autoAccept.acceptPolicy);
    }
  }, [autoAccept, signedIn, invite, joinAsSignedIn]);

  const post = (path: string, body?: unknown) =>
    fetch(`${props.apiUrl}${path}`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json", ...TUNNEL_HEADERS },
      body: body === undefined ? undefined : JSON.stringify(body),
    }).catch(() => null);

  const sendCode = async () => {
    setError(null);
    setBusy(true);
    const res = await post(`/auth/invites/${encodeURIComponent(props.token)}/code`);
    setBusy(false);
    if (!res?.ok) {
      setError(await problemTitle(t, res, t("errors.send")));
      return;
    }
    const body = (await res.json()) as CodeSent;
    setSent(body);
    setCooldown(body.resendInSeconds);
    setCode("");
    setStep("code");
  };

  const policyAnswer = !!invite?.policyRequired && agreed;

  const join = async (withName?: string) => {
    setError(null);
    setBusy(true);
    const res = await post(`/auth/invites/${encodeURIComponent(props.token)}/join`, {
      code,
      displayName: withName ?? null,
      acceptPolicy: policyAnswer,
    });
    if (!res?.ok) {
      setBusy(false);
      setError(await problemTitle(t, res, t("errors.generic")));
      return;
    }
    const body = await res.json();
    if (body.next === "name") {
      setBusy(false);
      setStep("name");
      return;
    }
    if (body.next === "mfa") {
      setBusy(false);
      setChallenge(body.challengeToken as string);
      setCode("");
      setStep("mfa");
      return;
    }
    // Joined, and signed in to accounts: let this app pick the session up.
    const done = body.joined as AcceptedInvite;
    props.finishSignIn(
      `/invite/${props.token}?welcome=${encodeURIComponent(done.orgId)}&pw=${body.offerPassword ? 1 : 0}`,
    );
  };

  const verifyMfa = async () => {
    setError(null);
    setBusy(true);
    const res = await post("/auth/mfa/verify-login", {
      challengeToken: challenge,
      code: code.trim(),
    });
    if (!res?.ok) {
      setBusy(false);
      setError(await problemTitle(t, res, t("errors.badCode")));
      return;
    }
    props.finishSignIn(`/invite/${props.token}?accept=1&policy=${policyAnswer ? 1 : 0}`);
  };

  // Six digits typed or pasted: go on without a click.
  useEffect(() => {
    if (step === "code" && code.length === 6 && !busy && !error) void join();
  }, [code, step]);

  if (loading) return <Loader />;

  if (step === "done" && joined) {
    return (
      <Done
        joined={joined}
        offerPassword={offerPassword}
        setPassword={props.setPassword}
        done={props.done}
      />
    );
  }

  if (invalid || !invite || !invite.redeemable) {
    return (
      <Panel icon={<MailWarning className="text-foreground-muted size-8" strokeWidth={1.5} />}>
        <h1 className="font-display text-foreground text-2xl">{t("invalid.title")}</h1>
        <p className="text-foreground-muted mt-2 text-sm">
          {invite && !invite.redeemable
            ? invite.invitedBy
              ? t("invalid.usedAskNamed", { name: invite.invitedBy })
              : t("invalid.usedAsk")
            : t("invalid.badLink")}
        </p>
        <Button asChild variant="outline" className="mt-6 w-full">
          <a href={props.homeHref}>{props.homeLabel}</a>
        </Button>
      </Panel>
    );
  }

  const errorLine = error && (
    <p className="text-danger mt-4 text-sm" role="alert">
      {error}
    </p>
  );

  const back = (to: Step) => (
    <button
      className="text-muted-foreground hover:text-foreground mb-6 inline-flex items-center gap-1.5 text-sm"
      onClick={() => {
        setError(null);
        setCode("");
        setStep(to);
      }}
      type="button"
    >
      <ArrowLeft className="size-4 rtl:rotate-180" />
      {t("back")}
    </button>
  );

  if (step === "code") {
    return (
      <Panel
        icon={<MailCheck className="text-primary size-8" strokeWidth={1.5} />}
        align="left"
        top={back("details")}
      >
        <h1 className="font-display text-foreground text-2xl">{t("code.title")}</h1>
        <p className="text-foreground-muted mt-2 text-sm">
          {t.rich("code.sent", {
            email: sent?.sentTo ?? "",
            minutes: Math.round((sent?.expiresInSeconds ?? 600) / 60),
            b: (chunks) => <span className="text-foreground">{chunks}</span>,
          })}
        </p>
        <form
          className="mt-6"
          onSubmit={(e) => {
            e.preventDefault();
            if (code.length === 6) void join();
          }}
        >
          <OtpInput
            length={6}
            onChange={(v) => {
              setError(null);
              setCode(v.replace(/\D/g, ""));
            }}
            value={code}
            disabled={busy}
          />
          {errorLine}
          <Button className="mt-6 w-full" disabled={busy || code.length !== 6} type="submit">
            {busy ? t("code.checking") : t("code.continue")}
          </Button>
        </form>
        <p className="text-foreground-muted mt-4 text-center text-sm">
          {t("code.notReceived")}{" "}
          {cooldown > 0 ? (
            <span>{t("code.resendIn", { seconds: cooldown })}</span>
          ) : (
            <button
              className="text-foreground font-medium hover:underline"
              disabled={busy}
              onClick={() => void sendCode()}
              type="button"
            >
              {t("code.resend")}
            </button>
          )}
        </p>
      </Panel>
    );
  }

  if (step === "name") {
    return (
      <Panel icon={<OrgMark invite={invite} />} align="left" top={back("code")}>
        <h1 className="font-display text-foreground text-2xl">{t("name.title")}</h1>
        <p className="text-foreground-muted mt-2 text-sm">
          {t("name.body", { org: invite.orgName, email: sent?.sentTo ?? invite.email })}
        </p>
        <form
          className="mt-6 space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (name.trim()) void join(name.trim());
          }}
        >
          <div className="space-y-1.5">
            <Label htmlFor="invite-name">{t("name.label")}</Label>
            <Input
              autoComplete="name"
              autoFocus
              id="invite-name"
              maxLength={100}
              onChange={(e) => setName(e.target.value)}
              placeholder={t("name.placeholder")}
              value={name}
            />
          </div>
          {errorLine}
          <Button className="w-full" disabled={busy || !name.trim()} type="submit">
            {busy ? t("name.creating") : t("name.submit", { org: invite.orgName })}
          </Button>
          <p className="text-foreground-muted text-xs leading-relaxed">
            {t.rich("name.consent", {
              terms: (chunks) => (
                <a
                  className="text-foreground underline underline-offset-4"
                  href={`${props.legalBaseUrl ?? ""}/terms-of-use`}
                  rel="noopener noreferrer"
                  target="_blank"
                >
                  {chunks}
                </a>
              ),
              privacy: (chunks) => (
                <a
                  className="text-foreground underline underline-offset-4"
                  href={`${props.legalBaseUrl ?? ""}/privacy-policy`}
                  rel="noopener noreferrer"
                  target="_blank"
                >
                  {chunks}
                </a>
              ),
            })}
          </p>
        </form>
      </Panel>
    );
  }

  if (step === "mfa") {
    return (
      <Panel icon={<OrgMark invite={invite} />} align="left" top={back("details")}>
        <h1 className="font-display text-foreground text-2xl">{t("mfa.title")}</h1>
        <p className="text-foreground-muted mt-2 text-sm">
          {useRecovery ? t("mfa.recoveryBody") : t("mfa.appBody")}
        </p>
        <form
          className="mt-6"
          onSubmit={(e) => {
            e.preventDefault();
            void verifyMfa();
          }}
        >
          {useRecovery ? (
            <Input
              aria-label={t("mfa.recoveryLabel")}
              autoComplete="one-time-code"
              autoFocus
              onChange={(e) => setCode(e.target.value)}
              value={code}
            />
          ) : (
            <OtpInput length={6} onChange={setCode} value={code} disabled={busy} />
          )}
          {errorLine}
          <Button className="mt-6 w-full" disabled={busy || code.trim().length < 6} type="submit">
            {busy ? t("mfa.verifying") : t("mfa.submit")}
          </Button>
          <button
            className="text-muted-foreground hover:text-foreground mt-3 w-full text-center text-sm"
            onClick={() => {
              setCode("");
              setError(null);
              setUseRecovery((v) => !v);
            }}
            type="button"
          >
            {useRecovery ? t("mfa.useApp") : t("mfa.useRecovery")}
          </button>
        </form>
      </Panel>
    );
  }

  // The invitation itself.
  const hasPolicy = !!invite.policyText || !!invite.policyUrl;
  const policyOk = !invite.policyRequired || agreed;

  return (
    <Panel icon={<OrgMark invite={invite} />}>
      <p className="text-foreground-muted text-sm">
        {invite.invitedBy
          ? t("details.invitedBy", { name: invite.invitedBy })
          : t("details.invited")}
      </p>
      <h1 className="font-display text-foreground mt-1 text-2xl">{invite.orgName}</h1>
      <p className="mt-3">
        <span className="border-border text-foreground inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium">
          {roleLabel(t, invite.role)}
        </span>
      </p>
      <p className="text-foreground-muted mt-3 text-sm">
        {t.rich("details.forUntil", {
          email: invite.email,
          date: format.dateTime(new Date(invite.expiresAt), { dateStyle: "medium" }),
          b: (chunks) => <span className="text-foreground">{chunks}</span>,
        })}
      </p>

      {signedIn && !invite.emailMatches ? (
        <div className="border-border bg-muted/40 mt-6 rounded-md border p-4 text-left text-sm">
          <p className="text-foreground font-medium">{t("details.otherAccountTitle")}</p>
          <p className="text-foreground-muted mt-1">
            {props.signedInEmail
              ? t("details.otherAccountBody", { current: props.signedInEmail, email: invite.email })
              : t("details.otherAccountBodyUnknown", { email: invite.email })}
          </p>
          <Button variant="outline" className="mt-3" onClick={props.onSwitchAccount}>
            {t("details.switch")}
          </Button>
        </div>
      ) : (
        <>
          {hasPolicy && (
            <div className="border-border mt-6 rounded-md border text-left">
              <p className="border-border text-foreground border-b px-4 py-2 text-sm font-medium">
                {t("details.policyTitle", { org: invite.orgName })}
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
                  {t("details.policyLink")}
                </a>
              )}
              {invite.policyRequired && (
                <label className="border-border flex items-start gap-2.5 border-t px-4 py-3 text-sm">
                  <Checkbox
                    className="mt-0.5"
                    checked={agreed}
                    onCheckedChange={(v) => setAgreed(v === true)}
                  />
                  <span className="text-foreground">{t("details.policyAccept")}</span>
                </label>
              )}
            </div>
          )}

          {errorLine}

          {signedIn ? (
            <Button
              className="mt-6 w-full"
              disabled={!policyOk || busy}
              onClick={() => void joinAsSignedIn(policyAnswer)}
            >
              {busy ? t("details.joining") : t("details.join", { org: invite.orgName })}
            </Button>
          ) : (
            <>
              <Button
                className="mt-6 w-full"
                disabled={!policyOk || busy}
                onClick={() => void sendCode()}
              >
                {busy ? t("details.sending") : t("details.accept")}
              </Button>
              <p className="text-foreground-muted mt-3 text-xs">
                {t("details.codeNote", { email: invite.email })}
              </p>
              <p className="text-foreground-muted mt-6 text-sm">
                {t("details.passwordInstead")}{" "}
                <a className="text-foreground font-medium hover:underline" href={props.signInHref}>
                  {t("details.signIn")}
                </a>
              </p>
            </>
          )}
        </>
      )}
    </Panel>
  );
};

const Done = ({
  joined,
  offerPassword,
  setPassword,
  done,
}: {
  joined: AcceptedInvite;
  offerPassword: boolean;
  setPassword: (password: string) => Promise<void>;
  done: InviteAcceptProps["done"];
}) => {
  const t = useTranslations("invite");
  const [password, setPw] = useState("");
  const [state, setState] = useState<"idle" | "saving" | "saved" | "skipped">(
    offerPassword ? "idle" : "skipped",
  );
  const [error, setError] = useState<string | null>(null);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < 8) {
      setError(t("done.passwordTooShort"));
      return;
    }
    setError(null);
    setState("saving");
    try {
      await setPassword(password);
      setState("saved");
    } catch (err) {
      setError(err instanceof Error ? err.message : t("done.saveFailed"));
      setState("idle");
    }
  };

  return (
    <Panel icon={<CheckCircle2 className="text-success size-8" strokeWidth={1.5} />}>
      <h1 className="font-display text-foreground text-2xl">
        {t("done.title", { org: joined.orgName })}
      </h1>
      <p className="text-foreground-muted mt-2 text-sm">
        {t("done.role", { role: roleLabel(t, joined.role) })} {done.description}
      </p>

      {(state === "idle" || state === "saving") && (
        <form className="border-border mt-6 rounded-md border p-4 text-left" onSubmit={save}>
          <p className="text-foreground text-sm font-medium">{t("done.passwordTitle")}</p>
          <p className="text-foreground-muted mt-1 text-xs">{t("done.passwordBody")}</p>
          <Input
            aria-label={t("done.passwordTitle")}
            autoComplete="new-password"
            className="mt-3"
            minLength={8}
            onChange={(e) => setPw(e.target.value)}
            placeholder={t("done.passwordPlaceholder")}
            type="password"
            value={password}
          />
          {error && (
            <p className="text-danger mt-2 text-xs" role="alert">
              {error}
            </p>
          )}
          <div className="mt-3 flex gap-2">
            <Button disabled={state === "saving"} size="sm" type="submit">
              {state === "saving" ? t("done.saving") : t("done.save")}
            </Button>
            <Button onClick={() => setState("skipped")} size="sm" type="button" variant="ghost">
              {t("done.skip")}
            </Button>
          </div>
        </form>
      )}
      {state === "saved" && <p className="text-success mt-4 text-sm">{t("done.saved")}</p>}

      <Button className="mt-6 w-full" onClick={() => done.onClick(joined)}>
        {done.label}
      </Button>
    </Panel>
  );
};

const Panel = ({
  icon,
  children,
  align = "center",
  top,
}: {
  icon: ReactNode;
  children: ReactNode;
  align?: "center" | "left";
  /** Above the icon, e.g. a back link. */
  top?: ReactNode;
}) => (
  <div className={`mx-auto w-full max-w-md ${align === "center" ? "text-center" : "text-left"}`}>
    {top}
    <div className={`mb-4 flex ${align === "center" ? "justify-center" : ""}`}>{icon}</div>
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
        <span className="font-display text-xl font-semibold">
          {invite.orgName.charAt(0).toUpperCase()}
        </span>
      ) : (
        <Building2 className="size-6" />
      )}
    </span>
  );
