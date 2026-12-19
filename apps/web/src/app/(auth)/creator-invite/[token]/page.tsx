"use client";

import { useFormatter, useTranslations } from "next-intl";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";

import { getApi, useApi } from "@datarango/api";
import { createAuthClient, useAuthStatus, useUser } from "@datarango/auth";
import { Button, Input, Label, Loader, TUNNEL_HEADERS } from "@datarango/ui";

import { AuthCard } from "@/components/auth/auth-card";
import { studioUrl } from "@/lib/studio-url";

const auth = createAuthClient();
const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8080";

interface CreatorInvitePreview {
  email: string;
  emailMatches: boolean;
  name: string | null;
  status: "pending" | "accepted" | "expired" | "revoked";
  redeemable: boolean;
  expiresAt: string;
  invitedBy: string | null;
  welcomeTokens: number;
  signedIn: boolean;
}

interface CodeSent {
  sentTo: string;
  resendInSeconds: number;
}

type Step = "invite" | "code" | "name" | "mfa";

/**
 * Accepting a creator invitation. Like an organization invitation: a code
 * emailed to the invited address proves the inbox, creates the account if
 * there isn't one (after a name), and signs in; two-factor still applies.
 * Someone already signed in as the invitee just accepts. Accepting makes
 * them a creator and credits their welcome tokens, then Studio opens.
 */
export default function CreatorInvitePage() {
  const { token } = useParams<{ token: string }>();
  const params = useSearchParams();
  const router = useRouter();
  const status = useAuthStatus();
  const user = useUser();
  const t = useTranslations("creatorInvite");
  const format = useFormatter();

  const preview = useApi.query<CreatorInvitePreview>(
    ["creator-invite", token, user?.id ?? "guest"],
    `/creator-invites/${token}`,
    { orgScoped: false, enabled: !!token && status !== "loading" },
  );
  const invite = preview.data;

  const [step, setStep] = useState<Step>("invite");
  const [sent, setSent] = useState<CodeSent | null>(null);
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [challenge, setChallenge] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const welcome = params.get("welcome") === "1";
  const offerPassword = params.get("pw") === "1";
  const signedIn = status === "authenticated";
  const tokens = format.number(invite?.welcomeTokens ?? 100_000);
  const here = `/creator-invite/${token}`;

  const post = (path: string, body?: unknown) =>
    fetch(`${API_URL}${path}`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json", ...TUNNEL_HEADERS },
      body: body === undefined ? undefined : JSON.stringify(body),
    }).catch(() => null);

  const problem = async (res: Response | null, fallback: string) => {
    if (!res) return t("errors.unreachable");
    const body = await res.json().catch(() => null);
    return (body?.title as string | undefined) ?? fallback;
  };

  /** Pick the accounts session up in this app, then come back here. */
  const finishSignIn = (path: string) =>
    window.location.assign(`/api/auth/signin?returnTo=${encodeURIComponent(path)}`);

  const acceptSignedIn = useCallback(async () => {
    setError(null);
    setBusy(true);
    try {
      await getApi().post(`/creator-invites/${token}/accept`);
      router.replace(`${here}?welcome=1`);
    } catch (e) {
      setError(e instanceof Error ? e.message : t("errors.generic"));
    } finally {
      setBusy(false);
    }
  }, [token, router, here, t]);

  // Back from two-factor, signed in: accept without another click.
  const autoStarted = useRef(false);
  useEffect(() => {
    if (
      params.get("accept") === "1" &&
      signedIn &&
      invite?.redeemable &&
      invite.emailMatches &&
      !autoStarted.current
    ) {
      autoStarted.current = true;
      void acceptSignedIn();
    }
  }, [params, signedIn, invite, acceptSignedIn]);

  const sendCode = async () => {
    setError(null);
    setBusy(true);
    const res = await post(`/auth/creator-invites/${encodeURIComponent(token)}/code`);
    setBusy(false);
    if (!res?.ok) {
      setError(await problem(res, t("errors.send")));
      return;
    }
    setSent((await res.json()) as CodeSent);
    setCode("");
    setStep("code");
  };

  const join = async (withName?: string) => {
    setError(null);
    setBusy(true);
    const res = await post(`/auth/creator-invites/${encodeURIComponent(token)}/join`, {
      code,
      displayName: withName ?? null,
    });
    if (!res?.ok) {
      setBusy(false);
      setError(await problem(res, t("errors.generic")));
      return;
    }
    const body = await res.json();
    if (body.next === "name") {
      setBusy(false);
      setName((body.suggestedName as string | null) ?? invite?.name ?? "");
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
    finishSignIn(`${here}?welcome=1&pw=${body.offerPassword ? 1 : 0}`);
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
      setError(await problem(res, t("errors.badCode")));
      return;
    }
    finishSignIn(`${here}?accept=1`);
  };

  // Six digits typed or pasted: go on without a click.
  useEffect(() => {
    if (step === "code" && code.length === 6 && !busy && !error) void join();
  }, [code, step]);

  if (welcome) {
    return <Welcome tokens={tokens} offerPassword={offerPassword && signedIn} />;
  }

  if (status === "loading" || preview.isLoading) return <Loader />;

  if (preview.error || !invite) {
    return (
      <AuthCard title={t("invalid.title")} subtitle={t("invalid.body")}>
        <span />
      </AuthCard>
    );
  }

  if (invite.status !== "pending") {
    return (
      <AuthCard
        title={t(`closed.${invite.status}.title`)}
        subtitle={t(`closed.${invite.status}.body`)}
      >
        {invite.status === "accepted" && (
          <Button className="w-full" onClick={() => window.location.assign(studioUrl("/"))}>
            {t("openStudio")}
          </Button>
        )}
      </AuthCard>
    );
  }

  const intro = (
    <div className="text-muted-foreground space-y-2 text-sm">
      <p>{invite.invitedBy ? t("intro.by", { name: invite.invitedBy }) : t("intro.anonymous")}</p>
      <p className="text-foreground font-medium">{t("intro.tokens", { tokens })}</p>
      <p>
        {t("intro.expires", {
          date: format.dateTime(new Date(invite.expiresAt), { dateStyle: "medium" }),
        })}
      </p>
    </div>
  );

  const errorLine = error && (
    <p role="alert" className="text-danger text-sm">
      {error}
    </p>
  );

  // Signed in already.
  if (signedIn) {
    return (
      <AuthCard title={t("title")} subtitle={t("subtitle")}>
        <div className="space-y-4">
          {intro}
          {invite.emailMatches ? (
            <Button className="w-full" disabled={busy} onClick={() => void acceptSignedIn()}>
              {busy ? t("accepting") : t("accept")}
            </Button>
          ) : (
            <>
              <p className="text-sm">
                {t("mismatch", { invited: invite.email, current: user?.email ?? "" })}
              </p>
              <Button className="w-full" variant="outline" onClick={() => auth.signOut(here)}>
                {t("switchAccount")}
              </Button>
            </>
          )}
          {errorLine}
        </div>
      </AuthCard>
    );
  }

  if (step === "code" || step === "mfa") {
    const mfa = step === "mfa";
    return (
      <AuthCard
        title={mfa ? t("mfa.title") : t("code.title")}
        subtitle={mfa ? t("mfa.body") : t("code.body", { email: sent?.sentTo ?? invite.email })}
      >
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            void (mfa ? verifyMfa() : join());
          }}
        >
          <div className="space-y-1.5">
            <Label htmlFor="code">{t("code.label")}</Label>
            <Input
              id="code"
              autoComplete="one-time-code"
              inputMode="numeric"
              autoFocus
              maxLength={mfa ? 10 : 6}
              value={code}
              onChange={(e) => {
                setError(null);
                setCode(mfa ? e.target.value : e.target.value.replace(/\D/g, ""));
              }}
            />
          </div>
          {errorLine}
          <Button className="w-full" type="submit" disabled={busy || code.trim().length < 6}>
            {busy ? t("checking") : t("continue")}
          </Button>
          {!mfa && (
            <Button
              className="w-full"
              type="button"
              variant="ghost"
              disabled={busy}
              onClick={() => void sendCode()}
            >
              {t("code.resend")}
            </Button>
          )}
        </form>
      </AuthCard>
    );
  }

  if (step === "name") {
    return (
      <AuthCard title={t("name.title")} subtitle={t("name.body")}>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            void join(name.trim());
          }}
        >
          <div className="space-y-1.5">
            <Label htmlFor="name">{t("name.label")}</Label>
            <Input
              id="name"
              autoComplete="name"
              autoFocus
              required
              maxLength={100}
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>
          {errorLine}
          <Button className="w-full" type="submit" disabled={busy || !name.trim()}>
            {busy ? t("accepting") : t("name.submit")}
          </Button>
        </form>
      </AuthCard>
    );
  }

  return (
    <AuthCard title={t("title")} subtitle={t("subtitle")}>
      <div className="space-y-4">
        {intro}
        <p className="text-sm">{t("codeHint", { email: invite.email })}</p>
        {errorLine}
        <Button className="w-full" disabled={busy} onClick={() => void sendCode()}>
          {busy ? t("sending") : t("sendCode")}
        </Button>
      </div>
    </AuthCard>
  );
}

/** Accepted: say what happened, offer a password, open Studio. */
const Welcome = ({ tokens, offerPassword }: { tokens: string; offerPassword: boolean }) => {
  const t = useTranslations("creatorInvite.welcome");
  const [password, setPassword] = useState("");
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const save = async () => {
    setError(null);
    setBusy(true);
    try {
      await getApi().post("/auth/password/set", { password });
      setSaved(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : t("passwordFailed"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthCard title={t("title")} subtitle={t("body", { tokens })}>
      <div className="space-y-4">
        {offerPassword && !saved && (
          <form
            className="space-y-2"
            onSubmit={(e) => {
              e.preventDefault();
              void save();
            }}
          >
            <Label htmlFor="password">{t("passwordLabel")}</Label>
            <p className="text-muted-foreground text-xs">{t("passwordHint")}</p>
            <Input
              id="password"
              type="password"
              autoComplete="new-password"
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            {error && (
              <p role="alert" className="text-danger text-sm">
                {error}
              </p>
            )}
            <Button
              type="submit"
              variant="outline"
              className="w-full"
              disabled={busy || password.length < 8}
            >
              {t("passwordSave")}
            </Button>
          </form>
        )}
        {saved && <p className="text-sm">{t("passwordSaved")}</p>}
        <Button className="w-full" onClick={() => window.location.assign(studioUrl("/"))}>
          {t("openStudio")}
        </Button>
      </div>
    </AuthCard>
  );
};
