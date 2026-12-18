"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";

import { ApiError, getApi } from "@datarango/api";
import { useUser } from "@datarango/auth";
import { Button, OtpInput, QrCode } from "@datarango/ui";

interface Enrollment {
  secret: string;
  provisioningUri: string;
}

interface RecoveryCodesResponse {
  recoveryCodes: string[];
}

type Stage = "idle" | "setup" | "codes" | "disable";

const message = (error: unknown, fallback: string) =>
  error instanceof ApiError ? error.message : fallback;

/**
 * TOTP two-factor setup (BACKEND-HANDOFF §4): enrol → scan/enter the secret →
 * confirm with a code → save one-time recovery codes; or disable with a code.
 */
export const MfaSection = () => {
  const t = useTranslations("settings");
  const user = useUser();
  const enabled = user?.mfaEnabled ?? false;

  const [stage, setStage] = useState<Stage>("idle");
  const [enrollment, setEnrollment] = useState<Enrollment | null>(null);
  const [codes, setCodes] = useState<string[]>([]);
  const [otp, setOtp] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const startEnrol = async () => {
    setBusy(true);
    setError(null);
    try {
      setEnrollment(await getApi().post<Enrollment>("/auth/mfa/enroll"));
      setStage("setup");
    } catch (e) {
      setError(message(e, t("mfa.startFailed")));
    }
    setBusy(false);
  };

  const confirm = async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await getApi().post<RecoveryCodesResponse>("/auth/mfa/confirm", { code: otp });
      setCodes(res.recoveryCodes);
      setStage("codes");
      setOtp("");
    } catch (e) {
      setError(message(e, t("mfa.badCode")));
    }
    setBusy(false);
  };

  const disable = async () => {
    setBusy(true);
    setError(null);
    try {
      await getApi().post("/auth/mfa/disable", { code: otp });
      window.location.reload(); // refresh the session's mfaEnabled flag
    } catch (e) {
      setError(message(e, t("mfa.badCode")));
      setBusy(false);
    }
  };

  return (
    <section className="border-hairline bg-card space-y-4 rounded-xs border p-6">
      <div className="flex items-start justify-between gap-4">
        <div className="space-y-1">
          <h2 className="font-heading text-ink text-lg">{t("mfa.title")}</h2>
          <p className="text-muted-foreground text-sm">
            {enabled ? t("mfa.onBody") : t("mfa.offBody")}
          </p>
        </div>
        {stage === "idle" && !enabled && (
          <Button onClick={startEnrol} disabled={busy}>
            {busy ? "…" : t("mfa.enable")}
          </Button>
        )}
        {stage === "idle" && enabled && (
          <Button variant="outline" onClick={() => setStage("disable")}>
            {t("mfa.disable")}
          </Button>
        )}
      </div>

      {stage === "setup" && enrollment && (
        <div className="space-y-4 border-t pt-4">
          <div className="space-y-2">
            <p className="text-sm font-medium">{t("mfa.step1")}</p>
            <QrCode value={enrollment.provisioningUri} label={t("mfa.qrLabel")} />
            <p className="text-muted-foreground text-xs">{t("mfa.cantScan")}</p>
            <code className="bg-muted block rounded-xs px-3 py-2 font-mono text-sm break-all">
              {enrollment.secret}
            </code>
          </div>
          <div className="space-y-2">
            <p className="text-sm font-medium">{t("mfa.step2")}</p>
            <OtpInput length={6} value={otp} onChange={setOtp} />
          </div>
          {error && <p className="text-error text-sm">{error}</p>}
          <div className="flex gap-2">
            <Button onClick={confirm} disabled={busy || otp.length !== 6}>
              {busy ? t("mfa.confirming") : t("mfa.confirm")}
            </Button>
            <Button variant="ghost" onClick={() => setStage("idle")}>
              {t("cancel")}
            </Button>
          </div>
        </div>
      )}

      {stage === "codes" && (
        <div className="space-y-3 border-t pt-4">
          <p className="text-sm font-medium">{t("mfa.codesTitle")}</p>
          <p className="text-muted-foreground text-sm">{t("mfa.codesBody")}</p>
          <div className="bg-muted grid grid-cols-2 gap-2 rounded-xs p-3 font-mono text-sm">
            {codes.map((c) => (
              <span key={c}>{c}</span>
            ))}
          </div>
          <Button onClick={() => window.location.reload()}>{t("mfa.done")}</Button>
        </div>
      )}

      {stage === "disable" && (
        <div className="space-y-3 border-t pt-4">
          <p className="text-sm font-medium">{t("mfa.disablePrompt")}</p>
          <OtpInput length={6} value={otp} onChange={setOtp} />
          {error && <p className="text-error text-sm">{error}</p>}
          <div className="flex gap-2">
            <Button variant="destructive" onClick={disable} disabled={busy || otp.length !== 6}>
              {busy ? t("mfa.disabling") : t("mfa.disableSubmit")}
            </Button>
            <Button variant="ghost" onClick={() => setStage("idle")}>
              {t("cancel")}
            </Button>
          </div>
        </div>
      )}
    </section>
  );
};
