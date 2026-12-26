"use client";

import { useTranslations } from "next-intl";
import { useState, type FormEvent, type ReactNode } from "react";

import { ORG_INDUSTRIES, ORG_SIZES, type OrgIndustryKey } from "../../lib/org-profile";
import { normalizeOrgName, orgNameOk, type OrgNameStatus } from "../../lib/org-name";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Label } from "../ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../ui/select";
import { CountrySelect } from "./country-select";
import { OrgNameHint } from "./org-name-hint";

/** What creating an organization sends. */
export interface NewOrg {
  name: string;
  country: string;
  industry: string;
  size: string;
}

/** Accounts' answer to asking for a code. `sent` is null when none was needed. */
export interface EmailCodeState {
  verified: boolean;
  sent: { maskedEmail: string } | null;
}

/**
 * Creating an organization, in two required steps: confirm your email with a
 * code (skipped once it is confirmed), then say what the organization is
 * called, where it is, what it does and how big it is. Accounts enforces both.
 *
 * Shared by the web app (after an organization sign-up) and the console (for
 * someone who belongs to none). The calls are passed in because this package
 * doesn't talk to the gateway; each one throws to show its message.
 */
export const OrgOnboarding = ({
  email,
  emailVerified,
  initialName = "",
  useNameStatus,
  onSendCode,
  onConfirmCode,
  onCreate,
}: {
  email: string;
  emailVerified: boolean;
  initialName?: string;
  /** A hook that checks the name while it is typed. */
  useNameStatus: (name: string) => OrgNameStatus;
  onSendCode: () => Promise<EmailCodeState>;
  onConfirmCode: (code: string) => Promise<unknown>;
  /** Creates it and moves on. Stay pending until the next page opens. */
  onCreate: (org: NewOrg) => Promise<unknown>;
}) => {
  const t = useTranslations("orgOnboarding");
  // Decided once: confirming in this visit shouldn't renumber the steps.
  const [askedToVerify] = useState(!emailVerified);
  const [confirmed, setConfirmed] = useState(false);
  const verified = emailVerified || confirmed;

  return (
    <div className="space-y-5">
      {askedToVerify && (
        <p className="text-muted-foreground text-sm" role="status">
          {t("step", { step: verified ? 2 : 1, total: 2 })}
        </p>
      )}
      {verified ? (
        <DetailsStep initialName={initialName} useNameStatus={useNameStatus} onCreate={onCreate} />
      ) : (
        <VerifyStep
          email={email}
          onSendCode={onSendCode}
          onConfirmCode={onConfirmCode}
          onVerified={() => setConfirmed(true)}
        />
      )}
    </div>
  );
};

/** Runs one call at a time and keeps what went wrong. */
const useAction = () => {
  const t = useTranslations("orgOnboarding");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const run = async (name: string, action: () => Promise<unknown>) => {
    setBusy(name);
    setError(null);
    try {
      await action();
    } catch (e) {
      setError(e instanceof Error && e.message ? e.message : t("failed"));
    } finally {
      setBusy(null);
    }
  };
  return { busy, error, run };
};

const Problem = ({ children }: { children: ReactNode }) =>
  children ? (
    <p role="alert" className="text-danger text-sm">
      {children}
    </p>
  ) : null;

const VerifyStep = ({
  email,
  onSendCode,
  onConfirmCode,
  onVerified,
}: {
  email: string;
  onSendCode: () => Promise<EmailCodeState>;
  onConfirmCode: (code: string) => Promise<unknown>;
  onVerified: () => void;
}) => {
  const t = useTranslations("orgOnboarding");
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const { busy, error, run } = useAction();

  const send = () =>
    run("send", async () => {
      const state = await onSendCode();
      // The link in the welcome email may have been used in the meantime.
      if (state.verified) onVerified();
      else setSentTo(state.sent?.maskedEmail ?? email);
    });

  const confirm = (e: FormEvent) => {
    e.preventDefault();
    void run("confirm", async () => {
      await onConfirmCode(code.trim());
      onVerified();
    });
  };

  return (
    <form className="space-y-4" onSubmit={confirm}>
      <div className="space-y-1">
        <h2 className="text-base font-medium">{t("verifyTitle")}</h2>
        <p className="text-muted-foreground text-sm">
          {sentTo ? t("codeSent", { email: sentTo }) : t("verifyBody", { email })}
        </p>
      </div>
      {sentTo && (
        <div className="max-w-48 space-y-1.5">
          <Label htmlFor="org-email-code">{t("code")}</Label>
          <Input
            id="org-email-code"
            autoFocus
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            value={code}
            onChange={(e) => setCode(e.target.value)}
          />
        </div>
      )}
      <Problem>{error}</Problem>
      <div className="flex flex-wrap gap-2">
        {sentTo && (
          <Button type="submit" disabled={code.trim().length < 6 || busy !== null}>
            {busy === "confirm" ? t("confirming") : t("confirm")}
          </Button>
        )}
        <Button
          type="button"
          variant={sentTo ? "outline" : "default"}
          disabled={busy !== null}
          onClick={() => void send()}
        >
          {busy === "send" ? t("sending") : sentTo ? t("resend") : t("sendCode")}
        </Button>
      </div>
    </form>
  );
};

const DetailsStep = ({
  initialName,
  useNameStatus,
  onCreate,
}: {
  initialName: string;
  useNameStatus: (name: string) => OrgNameStatus;
  onCreate: (org: NewOrg) => Promise<unknown>;
}) => {
  const t = useTranslations("orgOnboarding");
  const tg = useTranslations("console.settings.general");
  const [name, setName] = useState(initialName);
  const [country, setCountry] = useState<string | null>(null);
  const [industry, setIndustry] = useState("");
  const [size, setSize] = useState("");
  const nameStatus = useNameStatus(name);
  const { busy, error, run } = useAction();
  const ready = orgNameOk(nameStatus) && !!country && !!industry && !!size;

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (!ready || !country) return;
        void run("create", () =>
          onCreate({ name: normalizeOrgName(name), country, industry, size }),
        );
      }}
    >
      <div className="space-y-1">
        <h2 className="text-base font-medium">{t("detailsTitle")}</h2>
        <p className="text-muted-foreground text-sm">{t("detailsBody")}</p>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="org-name">{t("name")}</Label>
        <Input
          id="org-name"
          value={name}
          aria-invalid={nameStatus.state === "taken" || nameStatus.state === "invalid"}
          onChange={(e) => setName(e.target.value)}
        />
        <OrgNameHint name={name} status={nameStatus} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="org-country">{t("country")}</Label>
        <CountrySelect id="org-country" value={country} onChange={setCountry} />
        <p className="text-muted-foreground text-xs">{t("countryHint")}</p>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="org-industry">{tg("industry")}</Label>
        <Select value={industry} onValueChange={setIndustry}>
          <SelectTrigger id="org-industry" className="w-full">
            <SelectValue placeholder={tg("chooseOne")} />
          </SelectTrigger>
          <SelectContent>
            {Object.entries(ORG_INDUSTRIES).map(([key, value]) => (
              <SelectItem key={key} value={value}>
                {tg(`industries.${key as OrgIndustryKey}`)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="org-size">{tg("size")}</Label>
        <Select value={size} onValueChange={setSize}>
          <SelectTrigger id="org-size" className="w-full">
            <SelectValue placeholder={tg("sizePlaceholder")} />
          </SelectTrigger>
          <SelectContent>
            {ORG_SIZES.map((s) => (
              <SelectItem key={s} value={s}>
                {tg("sizePeople", { size: s })}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <Problem>{error}</Problem>
      <Button type="submit" className="w-full" disabled={!ready || busy !== null}>
        {busy ? t("creating") : t("create")}
      </Button>
    </form>
  );
};
