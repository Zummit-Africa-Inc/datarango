"use client";

import { useFormatter, useTranslations } from "next-intl";
import { useState } from "react";

import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Label,
  Skeleton,
} from "@datarango/ui";

import {
  useAccountDeletion,
  useCancelAccountDeletion,
  useRequestAccountDeletion,
  useSendDeletionCode,
} from "@/hooks/account";

/**
 * Delete your account (GDPR/NDPR erasure). Says what is deleted, what is kept
 * without your name, and the grace period; confirms with your password or an
 * emailed code; and, once scheduled, offers to cancel until the date.
 * Organizations you own block the request until ownership moves.
 */
export const DeleteAccountSection = () => {
  const t = useTranslations("settings.deletion");
  const tCommon = useTranslations("settings");
  const format = useFormatter();
  const { data: status, isLoading } = useAccountDeletion();
  const cancel = useCancelAccountDeletion();
  const [confirming, setConfirming] = useState(false);

  if (isLoading || !status) return <Skeleton skeleton="list" rows={3} />;

  const blocked = status.blockingOrgs.length > 0;

  return (
    <section className="border-danger bg-card space-y-4 rounded-xs border p-6">
      <div className="space-y-1">
        <h2 className="font-display text-foreground text-lg">{t("title")}</h2>
        <p className="text-muted-foreground text-sm">{t("body", { days: status.graceDays })}</p>
      </div>

      {status.scheduled && status.scheduledFor ? (
        <div className="space-y-3">
          <p className="text-foreground text-sm" role="status">
            {t(status.requestedByStaff ? "scheduledByStaff" : "scheduled", {
              date: format.dateTime(new Date(status.scheduledFor), {
                dateStyle: "long",
                timeStyle: "short",
              }),
            })}
          </p>
          <Button variant="outline" disabled={cancel.isPending} onClick={() => cancel.mutate()}>
            {cancel.isPending ? t("cancelling") : t("cancel")}
          </Button>
        </div>
      ) : (
        <>
          <dl className="space-y-3 text-sm">
            <div>
              <dt className="text-foreground font-medium">{t("deletedTitle")}</dt>
              <dd className="text-muted-foreground">{t("deletedBody")}</dd>
            </div>
            <div>
              <dt className="text-foreground font-medium">{t("keptTitle")}</dt>
              <dd className="text-muted-foreground">{t("keptBody")}</dd>
            </div>
            <div>
              <dt className="text-foreground font-medium">{t("graceTitle")}</dt>
              <dd className="text-muted-foreground">
                {t("graceBody", { days: status.graceDays })}
              </dd>
            </div>
          </dl>

          {blocked && (
            <div className="space-y-1 text-sm" role="alert">
              <p className="text-danger">{t("blocked")}</p>
              <ul className="text-muted-foreground list-disc pl-5">
                {status.blockingOrgs.map((org) => (
                  <li key={org.orgId}>{org.name}</li>
                ))}
              </ul>
            </div>
          )}

          <Button variant="destructive" disabled={blocked} onClick={() => setConfirming(true)}>
            {t("submit")}
          </Button>
        </>
      )}

      {confirming && (
        <ConfirmDeletion
          confirmation={status.confirmation}
          days={status.graceDays}
          onClose={() => setConfirming(false)}
          cancelLabel={tCommon("cancel")}
        />
      )}
    </section>
  );
};

const ConfirmDeletion = ({
  confirmation,
  days,
  onClose,
  cancelLabel,
}: {
  confirmation: "password" | "code";
  days: number;
  onClose: () => void;
  cancelLabel: string;
}) => {
  const t = useTranslations("settings.deletion");
  const request = useRequestAccountDeletion();
  const sendCode = useSendDeletionCode();
  const [secret, setSecret] = useState("");
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [typed, setTyped] = useState("");

  const byPassword = confirmation === "password";
  // The word is shown in the reader's language; any letter case is accepted.
  const phrase = t("typePhrase");
  const typedMatches = typed.trim().toLocaleLowerCase() === phrase.toLocaleLowerCase();
  const ready = secret.trim().length > 0 && typedMatches && !request.isPending;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!typedMatches) return;
    request.mutate(byPassword ? { password: secret } : { code: secret.trim() }, {
      onSuccess: onClose,
    });
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        <form onSubmit={submit} className="space-y-4">
          <DialogHeader>
            <DialogTitle>{t("confirmTitle")}</DialogTitle>
            <DialogDescription>{t("confirmBody", { days })}</DialogDescription>
          </DialogHeader>

          {byPassword ? (
            <div className="space-y-1.5">
              <Label htmlFor="delete-password">{t("password")}</Label>
              <Input
                id="delete-password"
                type="password"
                autoComplete="current-password"
                value={secret}
                onChange={(e) => setSecret(e.target.value)}
              />
            </div>
          ) : (
            <div className="space-y-2">
              <Button
                type="button"
                variant="outline"
                disabled={sendCode.isPending}
                onClick={() =>
                  sendCode.mutate(undefined, { onSuccess: (sent) => setSentTo(sent.maskedEmail) })
                }
              >
                {sentTo ? t("resendCode") : t("sendCode")}
              </Button>
              {sentTo && (
                <p className="text-muted-foreground text-sm">{t("codeSent", { email: sentTo })}</p>
              )}
              <Label htmlFor="delete-code">{t("code")}</Label>
              <Input
                id="delete-code"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                value={secret}
                onChange={(e) => setSecret(e.target.value)}
              />
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="delete-type-confirm">
              {t.rich("typeLabel", {
                phrase,
                strong: (chunks) => <strong className="text-foreground font-mono">{chunks}</strong>,
              })}
            </Label>
            <Input
              id="delete-type-confirm"
              autoComplete="off"
              spellCheck={false}
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              aria-invalid={typed.length > 0 && !typedMatches}
            />
          </div>

          <DialogFooter>
            <Button type="button" variant="ghost" onClick={onClose}>
              {cancelLabel}
            </Button>
            <Button type="submit" variant="destructive" disabled={!ready}>
              {request.isPending ? t("submitting") : t("confirm")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};
