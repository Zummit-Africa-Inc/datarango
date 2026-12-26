"use client";

import { useFormatter, useTranslations } from "next-intl";
import { useState } from "react";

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
  Label,
  Skeleton,
} from "@datarango/ui";

import {
  useConfirmStudent,
  useConfirmStudentCheck,
  useExtendStudent,
  useSendStudentCheck,
  useStartStudent,
  useStudentStatus,
  useWithdrawStudent,
  type StudentStatus,
} from "@/hooks/student";

/** How far ahead a completion date may be; accounts refuses anything later. */
const MAX_YEARS = 7;

/** `yyyy-MM-dd`, `days` and `years` from `from` (UTC, as accounts counts days). */
const isoDay = (from: Date, days = 0, years = 0) => {
  const d = new Date(from);
  d.setUTCFullYear(d.getUTCFullYear() + years);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
};

const useLongDate = () => {
  const format = useFormatter();
  return (iso: string) => format.dateTime(new Date(iso), { dateStyle: "long", timeZone: "UTC" });
};

/**
 * Proving you are a student: a code to a school address, asked for again every
 * year. Emails about the student price link to the tab this is on.
 */
export const StudentDiscount = () => {
  const t = useTranslations("settings.student");
  const { data, isLoading, isError, refetch } = useStudentStatus();

  return (
    <section className="border-border space-y-4 rounded-xs border p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-base">{t("title")}</h2>
          <p className="text-muted-foreground mt-1 max-w-prose text-sm">{t("body")}</p>
        </div>
        {data?.status === "active" && <Badge variant="success">{t("verified")}</Badge>}
      </div>
      {isError ? (
        <div className="flex flex-wrap items-center gap-3 text-sm" role="alert">
          <p>{t("loadFailed")}</p>
          <Button variant="outline" size="sm" onClick={() => void refetch()}>
            {t("retry")}
          </Button>
        </div>
      ) : isLoading || !data ? (
        <Skeleton skeleton="list" rows={2} />
      ) : data.status === "active" ? (
        <Verified status={data} />
      ) : (
        <Verify status={data} />
      )}
    </section>
  );
};

const Verify = ({ status }: { status: StudentStatus }) => {
  const t = useTranslations("settings.student");
  const start = useStartStudent();
  const confirm = useConfirmStudent();
  const [email, setEmail] = useState(status.schoolEmail ?? "");
  // A date that has passed is no use as a starting value.
  const [completion, setCompletion] = useState(
    status.status === "expired" ? "" : (status.expectedCompletionOn ?? ""),
  );
  const [editing, setEditing] = useState(false);
  const today = new Date();

  const send = () =>
    start.mutate(
      { schoolEmail: email.trim(), expectedCompletionOn: completion },
      { onSuccess: () => setEditing(false) },
    );

  if (status.status === "pending" && !editing) {
    return (
      <div className="space-y-4">
        <CodeForm
          sentTo={status.schoolEmail ?? email}
          onConfirm={(code) => confirm.mutate({ code })}
          confirming={confirm.isPending}
          onResend={send}
          resending={start.isPending}
        />
        <Button variant="ghost" size="sm" onClick={() => setEditing(true)}>
          {t("changeDetails")}
        </Button>
      </div>
    );
  }

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        send();
      }}
    >
      {(status.status === "expired" || status.status === "lapsed") && (
        <p className="text-sm" role="status">
          {t(status.status)}
        </p>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="student-email">{t("schoolEmail")}</Label>
          <Input
            id="student-email"
            type="email"
            autoComplete="off"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <p className="text-muted-foreground text-xs">{t("schoolEmailHint")}</p>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="student-completion">{t("completion")}</Label>
          <Input
            id="student-completion"
            type="date"
            required
            min={isoDay(today, 1)}
            max={isoDay(today, 0, MAX_YEARS)}
            value={completion}
            onChange={(e) => setCompletion(e.target.value)}
          />
          <p className="text-muted-foreground text-xs">{t("completionHint")}</p>
        </div>
      </div>
      <Button type="submit" disabled={!email.trim() || !completion || start.isPending}>
        {start.isPending ? t("sending") : t("sendCode")}
      </Button>
    </form>
  );
};

const CodeForm = ({
  sentTo,
  onConfirm,
  confirming,
  onResend,
  resending,
}: {
  sentTo: string;
  onConfirm: (code: string) => void;
  confirming: boolean;
  onResend: () => void;
  resending: boolean;
}) => {
  const t = useTranslations("settings.student");
  const [code, setCode] = useState("");

  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        onConfirm(code.trim());
      }}
    >
      <p className="text-sm" role="status">
        {t("codeSent", { email: sentTo })}
      </p>
      <div className="max-w-48 space-y-1.5">
        <Label htmlFor="student-code">{t("code")}</Label>
        <Input
          id="student-code"
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={6}
          value={code}
          onChange={(e) => setCode(e.target.value)}
        />
      </div>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={code.trim().length < 6 || confirming}>
          {confirming ? t("confirming") : t("confirm")}
        </Button>
        <Button type="button" variant="outline" disabled={resending} onClick={onResend}>
          {resending ? t("sending") : t("resend")}
        </Button>
      </div>
    </form>
  );
};

const Verified = ({ status }: { status: StudentStatus }) => {
  const t = useTranslations("settings.student");
  const date = useLongDate();
  const [dialog, setDialog] = useState<"extend" | "withdraw" | null>(null);

  return (
    <div className="space-y-4">
      <dl className="grid gap-3 text-sm sm:grid-cols-2">
        <div>
          <dt className="text-muted-foreground">{t("schoolEmail")}</dt>
          <dd className="break-all">{status.schoolEmail}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">{t("completion")}</dt>
          <dd>{status.expectedCompletionOn && date(status.expectedCompletionOn)}</dd>
        </div>
      </dl>

      {status.reverifyBy && <YearlyCheck status={status} by={date(status.reverifyBy)} />}

      <div className="flex flex-wrap gap-2">
        {status.canExtend && (
          <Button variant="outline" size="sm" onClick={() => setDialog("extend")}>
            {t("extend")}
          </Button>
        )}
        <Button variant="ghost" size="sm" onClick={() => setDialog("withdraw")}>
          {t("withdraw")}
        </Button>
      </div>

      {dialog === "extend" && <ExtendDialog status={status} onClose={() => setDialog(null)} />}
      {dialog === "withdraw" && <WithdrawDialog onClose={() => setDialog(null)} />}
    </div>
  );
};

const YearlyCheck = ({ status, by }: { status: StudentStatus; by: string }) => {
  const t = useTranslations("settings.student");
  const send = useSendStudentCheck();
  const confirm = useConfirmStudentCheck();
  const [sent, setSent] = useState(false);
  const sendCode = () => send.mutate(undefined, { onSuccess: () => setSent(true) });

  return (
    <div className="border-warning space-y-3 rounded-xs border p-4">
      <div className="text-sm">
        <p className="font-medium">{t("checkTitle", { date: by })}</p>
        <p className="text-muted-foreground mt-1">{t("checkBody")}</p>
      </div>
      {sent ? (
        <CodeForm
          sentTo={status.schoolEmail ?? ""}
          onConfirm={(code) => confirm.mutate({ code })}
          confirming={confirm.isPending}
          onResend={sendCode}
          resending={send.isPending}
        />
      ) : (
        <Button size="sm" disabled={send.isPending} onClick={sendCode}>
          {send.isPending ? t("sending") : t("sendCode")}
        </Button>
      )}
    </div>
  );
};

const ExtendDialog = ({ status, onClose }: { status: StudentStatus; onClose: () => void }) => {
  const t = useTranslations("settings.student");
  const tCommon = useTranslations("settings");
  const extend = useExtendStudent();
  const [day, setDay] = useState("");

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            extend.mutate({ expectedCompletionOn: day }, { onSuccess: onClose });
          }}
        >
          <DialogHeader>
            <DialogTitle>{t("extend")}</DialogTitle>
            <DialogDescription>{t("extendBody")}</DialogDescription>
          </DialogHeader>
          <div className="space-y-1.5">
            <Label htmlFor="student-extend">{t("newCompletion")}</Label>
            <Input
              id="student-extend"
              type="date"
              required
              min={
                status.expectedCompletionOn
                  ? isoDay(new Date(status.expectedCompletionOn), 1)
                  : undefined
              }
              max={isoDay(new Date(), 0, MAX_YEARS)}
              value={day}
              onChange={(e) => setDay(e.target.value)}
            />
          </div>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={onClose}>
              {tCommon("cancel")}
            </Button>
            <Button type="submit" disabled={!day || extend.isPending}>
              {t("extendConfirm")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};

const WithdrawDialog = ({ onClose }: { onClose: () => void }) => {
  const t = useTranslations("settings.student");
  const tCommon = useTranslations("settings");
  const withdraw = useWithdrawStudent();

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t("withdrawTitle")}</DialogTitle>
          <DialogDescription>{t("withdrawBody")}</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>
            {tCommon("cancel")}
          </Button>
          <Button
            variant="destructive"
            disabled={withdraw.isPending}
            onClick={() => withdraw.mutate(undefined, { onSuccess: onClose })}
          >
            {t("withdraw")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
