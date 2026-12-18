"use client";

import { useTranslations } from "next-intl";
import { Eye, EyeOff } from "lucide-react";
import { useState } from "react";

import { Button, Input, Label, Skeleton } from "@datarango/ui";

import { useAccountProfile, useChangePassword, useSetPassword } from "@/hooks/account";

const MIN = 8;

/**
 * Change a password you know (current + new + confirm), or set a first one
 * on an account that has none. Changing it signs out your other devices.
 */
export const PasswordSection = () => {
  const t = useTranslations("settings");
  const { data: profile, isLoading } = useAccountProfile();
  const change = useChangePassword();
  const setFirst = useSetPassword();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");

  if (isLoading || !profile) return <Skeleton skeleton="list" rows={3} />;

  const hasPassword = profile.hasPassword;
  const mismatch = confirm.length > 0 && confirm !== next;
  const tooShort = next.length > 0 && next.length < MIN;
  const pending = change.isPending || setFirst.isPending;
  const valid =
    next.length >= MIN && next === confirm && (!hasPassword || current.length > 0) && !pending;

  const clear = () => {
    setCurrent("");
    setNext("");
    setConfirm("");
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (hasPassword) {
      change.mutate({ currentPassword: current, newPassword: next }, { onSuccess: clear });
    } else {
      setFirst.mutate({ password: next }, { onSuccess: clear });
    }
  };

  return (
    <form onSubmit={submit} className="border-hairline bg-card space-y-5 rounded-xs border p-6">
      <div className="space-y-1">
        <h2 className="font-heading text-ink text-lg">
          {hasPassword ? t("password.changeTitle") : t("password.setTitle")}
        </h2>
        <p className="text-muted-foreground text-sm">
          {hasPassword ? t("password.changeBody") : t("password.setBody")}
        </p>
      </div>

      {hasPassword && (
        <PasswordField
          id="pw-current"
          label={t("password.current")}
          value={current}
          onChange={setCurrent}
          autoComplete="current-password"
        />
      )}
      <PasswordField
        id="pw-new"
        label={t("password.new")}
        value={next}
        onChange={setNext}
        autoComplete="new-password"
        error={tooShort ? t("password.tooShort", { min: MIN }) : undefined}
      />
      <PasswordField
        id="pw-confirm"
        label={t("password.confirm")}
        value={confirm}
        onChange={setConfirm}
        autoComplete="new-password"
        error={mismatch ? t("password.mismatch") : undefined}
      />

      <div className="flex gap-2">
        <Button type="submit" disabled={!valid}>
          {pending ? t("saving") : hasPassword ? t("password.update") : t("password.set")}
        </Button>
        <Button
          type="button"
          variant="ghost"
          disabled={pending || (!current && !next && !confirm)}
          onClick={clear}
        >
          {t("cancel")}
        </Button>
      </div>
    </form>
  );
};

const PasswordField = ({
  id,
  label,
  value,
  onChange,
  autoComplete,
  error,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  autoComplete: string;
  error?: string;
}) => {
  const t = useTranslations("settings");
  const [shown, setShown] = useState(false);
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <div className="relative">
        <Input
          id={id}
          type={shown ? "text" : "password"}
          className="pr-10"
          value={value}
          autoComplete={autoComplete}
          aria-invalid={!!error}
          onChange={(e) => onChange(e.target.value)}
        />
        <button
          type="button"
          onClick={() => setShown((s) => !s)}
          aria-label={shown ? t("password.hide") : t("password.show")}
          className="text-muted-foreground hover:text-ink absolute top-1/2 right-3 -translate-y-1/2"
        >
          {shown ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
        </button>
      </div>
      {error && <p className="text-danger text-xs">{error}</p>}
    </div>
  );
};
